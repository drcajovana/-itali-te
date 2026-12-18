// Čista logika skeniranja bar-koda knjige (bez kamere i bez pregledača), da je test:api proverava bez mreže.
// Kamera i detektor su u skener.js, a ekran u SkenerKoda.jsx.

import { uIsbn13 } from "./isbn.js";

// Šta je pročitano sa bar-koda → ISBN-13, ili null ako to nije bar-kod knjige.
// Knjige imaju EAN-13 koji počinje sa 978 ili 979 (ISBN). Ostali bar-kodovi (hrana, kozmetika, ISMN 979-0 za note) se odbacuju,
// kao i pogrešno pročitane cifre (ne slaže se kontrolna cifra).
export function isbnIzKoda(vrednost) {
  const s = String(vrednost ?? "").trim();
  if (!/^\d{13}$/.test(s) || !/^97[89]/.test(s) || s.startsWith("9790")) return null;
  return uIsbn13(s);
}

// Greška iz getUserMedia → ključ poruke u tekst.pretraga.skener.greske.
//   odbijeno   korisnik (ili uređaj) nije dozvolio kameru
//   nemaKamere nema kamere koja odgovara zahtevu
//   opsta      sve ostalo (kamera zauzeta, nije podržano...)
export function greskaKamere(greska) {
  const ime = greska?.name;
  if (ime === "NotAllowedError" || ime === "SecurityError" || ime === "PermissionDeniedError") return "odbijeno";
  if (ime === "NotFoundError" || ime === "DevicesNotFoundError" || ime === "OverconstrainedError") return "nemaKamere";
  return "opsta";
}

// ───────── potvrda čitanja ─────────
// Jedno čitanje sa kamere nije dovoljno: prva slika je često nefokusirana, a kontrolna cifra propušta oko svaki deseti pogrešno
// pročitan broj. Zato se ISBN prihvata tek kad se ISTI broj pročita u POTREBNO_ISTIH uzastopnih pokušaja (oko sekundu mirne kamere).
// Drugačiji broj počinje iznova; duža tišina (nema bar-koda u kadru) takođe; dva različita bar-koda u istom kadru se ne prihvataju
// (ne zna se koji je pravi).
export const POTREBNO_ISTIH = 4;
export const NAJVISE_PRAZNIH = 6;

// `primi(isbnovi)`: ISBN-ovi pročitani u JEDNOM pokušaju (niz, može i prazan). Vraća { potvrdjen, broj, potrebno, vise }:
//   potvrdjen  ISBN-13 kad je dovoljno puta zaredom pročitan, inače null;  broj  koliko puta zaredom do sada;  vise  u kadru je više različitih knjiga
export function napraviPotvrdu(potrebno = POTREBNO_ISTIH, najvisePrazno = NAJVISE_PRAZNIH) {
  let trenutni = null;
  let broj = 0;
  let prazno = 0;
  const stanje = (potvrdjen = null, vise = false) => ({ potvrdjen, broj, potrebno, vise });
  return {
    primi(isbnovi) {
      const razni = [...new Set((isbnovi ?? []).filter(Boolean))];
      if (razni.length > 1) {
        trenutni = null;
        broj = 0;
        prazno = 0;
        return stanje(null, true);
      }
      if (razni.length === 0) {
        if (++prazno > najvisePrazno) {
          trenutni = null;
          broj = 0;
        }
        return stanje();
      }
      prazno = 0;
      if (razni[0] === trenutni) broj++;
      else {
        trenutni = razni[0];
        broj = 1;
      }
      return stanje(broj >= potrebno ? trenutni : null);
    },
  };
}

// Rezultati Google pretrage za SKENIRANI ISBN: samo zapisi čiji je ISBN baš taj (pretraga po ISBN-u ume da vrati i druge knjige,
// a članu se ne nudi knjiga koja nije ona sa bar-koda).
export function rezultatiZaIsbn(rezultati, isbn) {
  const trazeni = uIsbn13(isbn);
  if (!trazeni || !Array.isArray(rezultati)) return [];
  return rezultati.filter((r) => uIsbn13(r?.isbn) === trazeni);
}
