// Čitanje teksta sa fotografije stranice (Tesseract.js), SAMO na uređaju. Slika se ne šalje i ne čuva; iz nje se čita tekst.
// Program, jezgro i jezički podaci su na našem sajtu (/ocr/, scripts/vite-ocr-plugin.mjs), pa se ni sa kojeg tuđeg servera
// (CDN) ništa ne preuzima. Biblioteka se učitava tek kad član prvi put pritisne „Скенирај текст" (dinamički uvoz), pa ne
// opterećuje početno učitavanje aplikacije. Čista logika (mere slike, uređivanje teksta, greške) je u ocr-logika.js.

import { DRUGI_POKUSAJ_ISPOD, izaberiBolje, JEZIK_PISMA, NAJVECA_STRANA_POJACANE, novaVelicina, ocistiCitanje, pojacajSive } from "./ocr-logika.js";

// Da li uređaj ume: pozadinski radnik, WebAssembly i otvaranje slike. Gde ne ume, dugme se ne prikazuje.
export function podrzanOcr() {
  return typeof window !== "undefined" && typeof Worker === "function" && typeof WebAssembly === "object" && typeof createImageBitmap === "function";
}

const greskaSlike = (uzrok) => Object.assign(new Error("slika", { cause: uzrok }), { kod: "slika" });

// Otvara fotografiju (uz ispravljanje okretanja iz podataka slike) i pravi od nje dve verzije za čitanje:
//   osnovno()   umanjeno na razumnu veličinu, u nijansama sive uz malo više kontrasta (dobro za čiste, osvetljene snimke)
//   pojacano()  za loše snimke (senka, zamućenje, šum): sivo, blago zamućeno, pa crno-belo po lokalnom svetlu (pojacajSive)
// Bitmapa ostaje otvorena dok se ne pozove zatvori(), jer se pojačana verzija pravi tek ako zatreba.
async function otvoriSliku(datoteka) {
  let bitmapa;
  try {
    bitmapa = await createImageBitmap(datoteka, { imageOrientation: "from-image" });
  } catch (e) {
    throw greskaSlike(e);
  }
  const nacrtaj = (najvise, filter) => {
    const { sirina, visina } = novaVelicina(bitmapa.width, bitmapa.height, najvise);
    const platno = document.createElement("canvas");
    platno.width = sirina;
    platno.height = visina;
    const ctx = platno.getContext("2d", { willReadFrequently: true });
    if (filter) ctx.filter = filter; // gde pregled ne podržava filter, slika ostaje u boji (i dalje se čita)
    ctx.drawImage(bitmapa, 0, 0, sirina, visina);
    return { platno, ctx, sirina, visina };
  };
  return {
    osnovno: () => nacrtaj(undefined, "grayscale(1) contrast(1.2)").platno,
    pojacano() {
      const { platno, ctx, sirina, visina } = nacrtaj(NAJVECA_STRANA_POJACANE);
      const slika = ctx.getImageData(0, 0, sirina, visina);
      const d = slika.data;
      const sivi = new Uint8Array(sirina * visina);
      for (let i = 0, p = 0; i < d.length; i += 4, p++) sivi[p] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
      const crnoBelo = pojacajSive(sivi, sirina, visina);
      for (let i = 0, p = 0; i < d.length; i += 4, p++) d[i] = d[i + 1] = d[i + 2] = crnoBelo[p];
      ctx.putImageData(slika, 0, 0);
      return platno;
    },
    zatvori: () => bitmapa.close?.(),
  };
}

// Pokreće čitanje. `naNapredak(faza, udeo)`: faza je "priprema" (učitavanje programa i jezika) ili "citanje", udeo 0..1.
// Čita se najpre osnovna verzija slike; ako je čitač nesiguran (pouzdanost ispod DRUGI_POKUSAJ_ISPOD), čita se i pojačana, pa se
// uzima bolje čitanje (faza "drugi"). Vraća { gotovo, otkazi }: `gotovo` je obećanje sa { tekst (sirov), pouzdanost 0..100 }, `otkazi()` prekida čitanje (obećanje tada puca sa name "AbortError").
export function pokreniCitanje(datoteka, pismo, naNapredak = () => {}) {
  let radnik = null;
  let zatvoriSliku = null;
  let drugiProlaz = false;
  let otkazano = false;
  const prekid = () => Object.assign(new Error("otkazano"), { name: "AbortError" });
  // Prekinuto čitanje ne završava obećanje samo od sebe (radnik je ugašen usred posla), pa se prekid prijavljuje posebno.
  let javiPrekid;
  const prekinuto = new Promise((_, odbij) => {
    javiPrekid = () => odbij(prekid());
  });
  prekinuto.catch(() => {}); // da neobrađen prekid ne završi kao greška u konzoli

  const glavno = (async () => {
    const slika = await otvoriSliku(datoteka);
    zatvoriSliku = slika.zatvori;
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
        if (m.status === "recognizing text") naNapredak(drugiProlaz ? "drugi" : "citanje", m.progress);
        else naNapredak("priprema", m.progress ?? 0);
      },
    });
    if (otkazano) throw prekid();
    naNapredak("citanje", 0);
    const procitaj = async (platno) => {
      const { data } = await radnik.recognize(platno, {}, { text: true, blocks: true });
      if (otkazano) throw prekid();
      return ocistiCitanje(data);
    };
    let rezultat = await procitaj(slika.osnovno());
    if (!(rezultat.pouzdanost >= DRUGI_POKUSAJ_ISPOD)) {
      drugiProlaz = true;
      naNapredak("drugi", 0);
      rezultat = izaberiBolje(rezultat, await procitaj(slika.pojacano()));
    }
    return rezultat;
  })().finally(() => {
    zatvoriSliku?.();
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
