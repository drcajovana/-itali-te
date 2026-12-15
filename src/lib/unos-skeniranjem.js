// Unos knjige u fond skeniranjem bar-koda (ekran /bibliotekar/unos): čista logika, bez klijenta i kamere, da je test:api proverava bez mreže.
// Kamera i čitanje ISBN-a su isti kao na pretrazi (skener.js, skener-logika.js, SkenerKoda.jsx); ovde je samo ono što sledi:
// kartica za pročitani ISBN (već postoji u bazi, ili podaci iz Google Books-a, ili samo ISBN) koja ide kroz postojeće čuvanje.
import { uIsbn13 } from "./isbn.js";
import { proceniRezultat } from "./unos-knjiga.js";

const urediTekst = (v) => String(v ?? "").replace(/\s+/g, " ").trim();

// Rezultat za karticu: SAMO ono što sme da se sačuva uz potvrdu (naslov, autor, izdavač, godina, ISBN-13). Nikad opis, nikad
// korica ni adresa (CLAUDE.md, „Šta se ne radi": Google Books je pomoć pri pretrazi uživo, ne izvor podataka). Google-ova korica
// zato ne dolazi do kartice, pa je ni „Sačuvaj" ne može preuzeti.
function cistRezultat({ naslov, autori, izdavac, godina }, isbn) {
  return {
    naslov: urediTekst(naslov),
    autori: (Array.isArray(autori) ? autori : []).map(urediTekst).filter(Boolean),
    izdavac: urediTekst(izdavac),
    godina: godina ? Number(godina) || null : null,
    isbn,
  };
}

// Odgovor Google pretrage po ISBN-u → rezultat za karticu, ili null. Uzima se samo zapis čiji je ISBN baš skenirani
// (pretraga po ISBN-u ume da vrati i druge knjige), a bez naslova nema šta da se prikaže.
export function izaberiPoIsbnu(rezultati, isbn) {
  const trazeni = uIsbn13(isbn);
  if (!trazeni || !Array.isArray(rezultati)) return null;
  const nadjen = rezultati.find((r) => uIsbn13(r?.isbn) === trazeni && urediTekst(r?.naslov));
  return nadjen ? cistRezultat(nadjen, trazeni) : null;
}

// Red iz naše baze (izlaz trazi_knjige) → rezultat za karticu (isti oblik kao iz Google-a, autor je jedan tekst).
export const rezultatIzPostojece = (k) => cistRezultat({ naslov: k.naslov, autori: k.autor ? [k.autor] : [], izdavac: k.izdavac, godina: k.godina }, uIsbn13(k.isbn) ?? "");

// Matična knjiga sa istim ISBN-om-13 među redovima iz baze (spojeni duplikati se ne vide u pretrazi), ili undefined.
export const postojecaPoIsbnu = (redovi, isbn) => (redovi ?? []).find((k) => uIsbn13(k.isbn) === uIsbn13(isbn));

// Kartica koja već postoji za taj ISBN (skenirana ili učitana sa linka), da ista knjiga ne bude dvaput na spisku.
export function karticaZaIsbn(stavke, isbn) {
  const trazeni = uIsbn13(isbn);
  return trazeni ? (stavke ?? []).find((s) => !s.sacuvano && uIsbn13(s.isbn ?? s.forma?.isbn) === trazeni) : undefined;
}

// Početno stanje kartice za skenirani ISBN. Stanje je „Imamo" (u fondu), 1 primerak: to je razlog skeniranja. Postojeći zapis se
// pokazuje kroz isti okvir „Ova knjiga već postoji u bazi" kao pri običnom čuvanju (dodavanje primerka ga stavlja u fond).
//   postojeca  red iz baze ili undefined;  rezultat  izlaz izaberiPoIsbnu ili null
export function pocetnoStanjeSkenirane({ isbn, postojeca, rezultat }) {
  if (postojeca) {
    return { status: "postoji", rezultat: null, duplikati: { poIsbn: [postojeca], poTekstu: [] }, podaci: rezultatIzPostojece(postojeca) };
  }
  if (rezultat) return { status: proceniRezultat(rezultat), rezultat, duplikati: null, podaci: rezultat }; // prepoznato ili delimično (npr. bez autora)
  return { status: "delimicno", rezultat: null, duplikati: null, podaci: { naslov: "", autori: [], izdavac: "", godina: null, isbn } };
}
