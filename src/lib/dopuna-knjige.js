// Dopuna podataka o knjizi koju je dodao član (ekran „Набавка"): bibliotekar ili administrator nalepi adresu stranice knjige,
// pročita se izdavač, godina i korica, a on proveri, upiše odluku („Имамо" / „Набављамо") i sačuva.
// Čista logika (bez React-a i bez mreže), da je proverava test:api.
//
// Sa stranice se NIKAD ne uzimaju naslov, autor, ISBN ni opis: menja se samo izdavač i godina (i korica, posebnim tokom
// api/korica-iz-linka.js). Ništa se ne upisuje dok bibliotekar ne pritisne „Сачувај".
import { normalizuj } from "./nabavka-logika.js";

export const ODLUKE_DOPUNE = ["imamo", "nabavljamo"];
const NAJVISE_IZDAVAC = 150;

const urediTekst = (v) => String(v ?? "").replace(/\s+/g, " ").trim();

// Šta nudi pročitana stranica: izdavač i godina za polja (prazno ako stranica to ne zna), korica (adresa predloga)
// i da li se naslov sa stranice razlikuje od naslova knjige (upozorenje da je adresa možda tuđa).
export function predlogDopune(knjiga, rezultat) {
  const izdavac = urediTekst(rezultat?.izdavac);
  const godina = Number.isInteger(Number(rezultat?.godina)) && Number(rezultat.godina) > 0 ? String(rezultat.godina) : "";
  const korica = typeof rezultat?.korica === "string" && rezultat.korica.trim() ? rezultat.korica.trim() : null;
  return {
    izdavac,
    godina,
    korica,
    naslov: urediTekst(rezultat?.naslov),
    autor: Array.isArray(rezultat?.autori) ? rezultat.autori.map(urediTekst).filter(Boolean).join(", ") : "",
    drugaKnjiga: !naslovSePoklapa(knjiga?.naslov, rezultat?.naslov),
    nista: !izdavac && !godina && !korica,
  };
}

// Naslovi se poklapaju ako dele bar jednu reč od 3+ slova (bez obzira na pismo i kvačice). Kad naslova nema na nekoj strani, nema šta da se poredi.
export function naslovSePoklapa(naslovKnjige, naslovStranice) {
  const a = normalizuj(naslovKnjige);
  const b = normalizuj(naslovStranice);
  if (!a || !b) return true;
  const reciB = new Set(b.split(/[^a-z0-9]+/).filter((r) => r.length >= 3));
  return a.split(/[^a-z0-9]+/).some((r) => r.length >= 3 && reciB.has(r)) || a === b;
}

// Provera polja pre čuvanja. Vraća { ok: true, podaci: { izdavac, godina } } ili { ok: false, polje, razlog }.
export function urediDopunu(unos) {
  const izdavac = urediTekst(unos?.izdavac);
  const godinaTekst = urediTekst(unos?.godina);
  if (izdavac.length > NAJVISE_IZDAVAC) return { ok: false, polje: "izdavac", razlog: "predugo" };
  let godina = null;
  if (godinaTekst) {
    if (!/^\d{4}$/.test(godinaTekst) || Number(godinaTekst) < 1400 || Number(godinaTekst) > 2200) return { ok: false, polje: "godina", razlog: "neispravno" };
    godina = Number(godinaTekst);
  }
  return { ok: true, podaci: { izdavac: izdavac || null, godina } };
}
