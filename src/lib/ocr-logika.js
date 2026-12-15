// Čista logika čitanja teksta sa slike (bez kamere, bez biblioteke), da je test:api proverava bez mreže.
// Čitanje je u ocr.js, ekran u components/SkenerTeksta.jsx.

// Pismo knjige → jezik za Tesseract (podaci su na našem sajtu, /ocr/lang/).
export const PISMA = ["cirilica", "latinica"];
export const JEZIK_PISMA = { cirilica: "srp", latinica: "srp_latn" };

// Najveća stranica slike koja se šalje na čitanje (u pikselima): veća slika samo usporava, a ne čita bolje.
export const NAJVECA_STRANA_SLIKE = 1800;

// Nove mere slike tako da duža strana ne pređe `najvise`; manja slika ostaje kakva jeste.
export function novaVelicina(sirina, visina, najvise = NAJVECA_STRANA_SLIKE) {
  const duza = Math.max(sirina, visina);
  if (!(duza > najvise)) return { sirina, visina };
  const razmera = najvise / duza;
  return { sirina: Math.max(1, Math.round(sirina * razmera)), visina: Math.max(1, Math.round(visina * razmera)) };
}

// Sirov izlaz čitača → tekst za belešku. Svaki red slike je u izlazu poseban red, a to je u belešci ružno:
//   - obični prelom reda postaje razmak;
//   - prazan red ostaje kraj pasusa samo ako prethodni pasus završava znakom kraja rečenice (. ! ? … : ” »); inače je to
//     razmak između redova koji je čitač pogrešno shvatio kao pasus, pa se redovi spajaju;
//   - reč prelomljena crticom na kraju reda („чита-\nоци") se spaja, ako sledeći red počinje malim slovom;
//   - višestruki razmaci se skupljaju, razmaci sa krajeva se skidaju.
const KRAJ_RECENICE = /[.!?…:»”"”)]$/u;

export function urediProcitanTekst(sirovo) {
  const redovi = String(sirovo ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u00ad/g, "") // meka crtica
    .split("\n")
    .map((r) => r.replace(/[^\S\n]+/g, " ").trim());
  const pasusi = [];
  let tekuci = "";
  let prazanRed = false;
  for (const red of redovi) {
    if (red === "") {
      prazanRed = true;
      continue;
    }
    if (!tekuci) {
      tekuci = red;
    } else if (prazanRed && KRAJ_RECENICE.test(tekuci)) {
      pasusi.push(tekuci);
      tekuci = red;
    } else if (/\p{L}-$/u.test(tekuci) && /^\p{Ll}/u.test(red)) {
      tekuci = tekuci.slice(0, -1) + red;
    } else {
      tekuci = `${tekuci} ${red}`;
    }
    prazanRed = false;
  }
  if (tekuci) pasusi.push(tekuci);
  return pasusi.join("\n\n");
}

// Ubacivanje pročitanog teksta u polje: iza onoga što već piše, odvojeno praznim redom; najviše `najvise` znakova.
// Vraća { tekst, skraceno }.
export function ubaciProcitano(postojeci, novi, najvise) {
  const staro = String(postojeci ?? "").trimEnd();
  const dodatak = String(novi ?? "").trim();
  const ukupno = staro ? (dodatak ? `${staro}\n\n${dodatak}` : staro) : dodatak;
  return ukupno.length > najvise ? { tekst: ukupno.slice(0, najvise).trimEnd(), skraceno: true } : { tekst: ukupno, skraceno: false };
}

// Greška pri pripremi slike ili čitanju → ključ u tekst.beleske.skener.greske.
//   slika    slika se ne može otvoriti (neispravna ili nepodržana datoteka)
//   opsta    ostalo (nema WebAssembly-ja, nema memorije, datoteke za čitanje se nisu preuzele...)
export function greskaCitanja(e) {
  const ime = e?.name ?? "";
  if (e?.kod === "slika" || ime === "InvalidStateError" || ime === "EncodingError") return "slika";
  return "opsta";
}
