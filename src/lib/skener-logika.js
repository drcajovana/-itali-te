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
