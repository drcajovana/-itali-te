// Čitanje teksta sa fotografije stranice (Tesseract.js), SAMO na uređaju. Slika se ne šalje i ne čuva; iz nje se čita tekst.
// Program, jezgro i jezički podaci su na našem sajtu (/ocr/, scripts/vite-ocr-plugin.mjs), pa se ni sa kojeg tuđeg servera
// (CDN) ništa ne preuzima. Biblioteka se učitava tek kad član prvi put pritisne „Скенирај текст" (dinamički uvoz), pa ne
// opterećuje početno učitavanje aplikacije. Čista logika (mere slike, uređivanje teksta, greške) je u ocr-logika.js.

import { JEZIK_PISMA, novaVelicina } from "./ocr-logika.js";

// Da li uređaj ume: pozadinski radnik, WebAssembly i otvaranje slike. Gde ne ume, dugme se ne prikazuje.
export function podrzanOcr() {
  return typeof window !== "undefined" && typeof Worker === "function" && typeof WebAssembly === "object" && typeof createImageBitmap === "function";
}

const greskaSlike = (uzrok) => Object.assign(new Error("slika", { cause: uzrok }), { kod: "slika" });

// Fotografija → platno umanjeno na razumnu veličinu, u nijansama sive uz malo više kontrasta (čitanje je bolje na štampanom tekstu).
async function pripremiSliku(datoteka) {
  let bitmapa;
  try {
    bitmapa = await createImageBitmap(datoteka, { imageOrientation: "from-image" });
  } catch (e) {
    throw greskaSlike(e);
  }
  try {
    const { sirina, visina } = novaVelicina(bitmapa.width, bitmapa.height);
    const platno = document.createElement("canvas");
    platno.width = sirina;
    platno.height = visina;
    const ctx = platno.getContext("2d");
    ctx.filter = "grayscale(1) contrast(1.2)"; // gde pregled ne podržava filter, slika ostaje u boji (i dalje se čita)
    ctx.drawImage(bitmapa, 0, 0, sirina, visina);
    return platno;
  } finally {
    bitmapa.close?.();
  }
}

// Pokreće čitanje. `naNapredak(faza, udeo)`: faza je "priprema" (učitavanje programa i jezika) ili "citanje", udeo 0..1.
// Vraća { gotovo, otkazi }: `gotovo` je obećanje sa sirovim tekstom, `otkazi()` prekida čitanje (obećanje tada puca sa name "AbortError").
export function pokreniCitanje(datoteka, pismo, naNapredak = () => {}) {
  let radnik = null;
  let otkazano = false;
  const prekid = () => Object.assign(new Error("otkazano"), { name: "AbortError" });
  // Prekinuto čitanje ne završava obećanje samo od sebe (radnik je ugašen usred posla), pa se prekid prijavljuje posebno.
  let javiPrekid;
  const prekinuto = new Promise((_, odbij) => {
    javiPrekid = () => odbij(prekid());
  });
  prekinuto.catch(() => {}); // da neobrađen prekid ne završi kao greška u konzoli

  const glavno = (async () => {
    const platno = await pripremiSliku(datoteka);
    if (otkazano) throw prekid();
    const { createWorker } = await import("tesseract.js");
    if (otkazano) throw prekid();
    const koren = `${window.location.origin}/ocr`;
    naNapredak("priprema", 0);
    radnik = await createWorker(JEZIK_PISMA[pismo], 1, {
      workerPath: `${koren}/worker.min.js`,
      corePath: `${koren}/core`,
      langPath: `${koren}/lang`,
      gzip: true,
      logger: (m) => {
        if (m.status === "recognizing text") naNapredak("citanje", m.progress);
        else naNapredak("priprema", m.progress ?? 0);
      },
    });
    if (otkazano) throw prekid();
    naNapredak("citanje", 0);
    const { data } = await radnik.recognize(platno);
    if (otkazano) throw prekid();
    return data.text;
  })().finally(() => {
    radnik?.terminate().catch(() => {}); // oslobađa memoriju (jezgro i model su veliki)
    radnik = null;
  });
  const gotovo = Promise.race([glavno, prekinuto]);

  return {
    gotovo,
    otkazi() {
      otkazano = true;
      javiPrekid();
      radnik?.terminate().catch(() => {});
    },
  };
}
