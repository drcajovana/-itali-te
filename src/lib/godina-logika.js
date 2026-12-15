// Čista logika „Моја читалачка година" i značaka (bez Supabase klijenta), da je test:api proverava bez mreže.
// Upiti ka bazi su u godina.js. Ulaz su redovi PROČITANIH knjiga sa police:
//   { status, datum_kraja: "2026-10-20" | null, ukupno_strana, knjiga: { id, naslov, autor, zanrovi } }
// Knjiga se broji u godinu u kojoj je označena kao pročitana (datum_kraja); pročitana bez datuma ulazi samo u značke.

import { brojStrane } from "./polica-logika.js";

export const NAJVECI_CILJ = 365; // ista granica je u bazi (0035)

// Godina iz datuma „YYYY-MM-DD", ili null.
export function godinaDatuma(iso) {
  const m = /^(\d{4})-\d{2}-\d{2}$/.exec(String(iso ?? ""));
  return m ? Number(m[1]) : null;
}

// Cilj iz polja forme: ceo broj od 1 do 365, inače null.
export function uredjenCilj(v) {
  const t = String(v ?? "").trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= NAJVECI_CILJ ? n : null;
}

const procitane = (redovi) => (redovi ?? []).filter((r) => r?.status === "procitano" && r.knjiga);

// Pročitane knjige koje su završene u datoj godini.
export function procitaneUGodini(redovi, godina) {
  return procitane(redovi).filter((r) => godinaDatuma(r.datum_kraja) === godina);
}

// Godine koje se nude u pregledu, najnovija prva: tekuća (uvek), svaka u kojoj je nešto pročitano i svaka sa ciljem.
export function godineSaPodacima(redovi, ciljevi, tekuca) {
  const godine = new Set([tekuca]);
  for (const r of procitane(redovi)) {
    const g = godinaDatuma(r.datum_kraja);
    if (g) godine.add(g);
  }
  for (const c of ciljevi ?? []) godine.add(c.godina);
  return [...godine].sort((a, b) => b - a);
}

// Žanrovi jedne knjige: bez praznih i bez ponavljanja (veliko i malo slovo se ne razlikuju).
function zanroviKnjige(knjiga) {
  const videno = new Map();
  for (const z of knjiga?.zanrovi ?? []) {
    const naziv = String(z ?? "").trim();
    if (naziv && !videno.has(naziv.toLocaleLowerCase("sr"))) videno.set(naziv.toLocaleLowerCase("sr"), naziv);
  }
  return [...videno];
}

// Pregled jedne godine. `ocene` je Map: id knjige → moja ocena (1 do 10).
//   knjiga   koliko je knjiga pročitano
//   strane   null kad nijedna knjiga nema upisan broj strana; inače { zbir, nepotpuno } (nepotpuno: bar jednoj knjizi broj strana nedostaje)
//   zanr     najčešći žanr među pročitanim (pri istom broju, po abecedi), ili null
//   najbolja najviša moja ocena među pročitanim (pri istoj oceni, kasnije završena), ili null: { naslov, autor, ocena }
export function pregledGodine(redovi, ocene, godina) {
  const knjige = procitaneUGodini(redovi, godina);

  let zbir = 0;
  let saStranama = 0;
  for (const r of knjige) {
    const s = brojStrane(r.ukupno_strana, 1);
    if (s !== null) {
      zbir += s;
      saStranama += 1;
    }
  }

  const brojac = new Map();
  for (const r of knjige) {
    for (const [kljuc, naziv] of zanroviKnjige(r.knjiga)) {
      const stari = brojac.get(kljuc);
      brojac.set(kljuc, { naziv: stari?.naziv ?? naziv, n: (stari?.n ?? 0) + 1 });
    }
  }
  const zanr = [...brojac.values()].sort((a, b) => b.n - a.n || a.naziv.localeCompare(b.naziv, "sr"))[0]?.naziv ?? null;

  let najbolja = null;
  for (const r of knjige) {
    const ocena = ocene?.get?.(r.knjiga.id) ?? null;
    if (!(ocena >= 1 && ocena <= 10)) continue;
    const bolja = !najbolja || ocena > najbolja.ocena || (ocena === najbolja.ocena && String(r.datum_kraja) > najbolja.datum);
    if (bolja) najbolja = { naslov: r.knjiga.naslov, autor: r.knjiga.autor ?? null, ocena, datum: String(r.datum_kraja) };
  }

  return {
    knjiga: knjige.length,
    strane: saStranama ? { zbir, nepotpuno: saStranama < knjige.length } : null,
    zanr,
    najbolja: najbolja ? { naslov: najbolja.naslov, autor: najbolja.autor, ocena: najbolja.ocena } : null,
  };
}

// Broj sa tačkom za hiljade, kako se piše kod nas: 2140 → „2.140".
export function brojSaTackom(n) {
  return String(Math.trunc(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Procenat cilja (0 do 100, zaokružen naniže); pretekao cilj je 100.
export function procenatCilja(procitano, cilj) {
  if (!(cilj > 0)) return 0;
  return Math.min(100, Math.floor((Math.max(0, procitano) * 100) / cilj));
}

// Značke: tri za broj pročitanih knjiga (i prva), jedna za tri različita žanra i jedna za ispunjen cilj u bilo kojoj godini.
// `vrsta` kaže šta se broji (knjige, zanrovi, cilj); `fali` je koliko još treba (0 kad je značka stečena).
export const ZNACKE = [
  { kljuc: "prva", vrsta: "knjige", prag: 1 },
  { kljuc: "pet", vrsta: "knjige", prag: 5 },
  { kljuc: "deset", vrsta: "knjige", prag: 10 },
  { kljuc: "dvadesetPet", vrsta: "knjige", prag: 25 },
  { kljuc: "zanrovi", vrsta: "zanrovi", prag: 3 },
  { kljuc: "cilj", vrsta: "cilj", prag: 1 },
];

export function znacke(redovi, ciljevi) {
  const sve = procitane(redovi);
  const zanrovi = new Set();
  for (const r of sve) for (const [kljuc] of zanroviKnjige(r.knjiga)) zanrovi.add(kljuc);
  const ispunjen = (ciljevi ?? []).some((c) => procitaneUGodini(redovi, c.godina).length >= c.broj);
  const trenutno = { knjige: sve.length, zanrovi: zanrovi.size, cilj: ispunjen ? 1 : 0 };
  return ZNACKE.map((z) => ({ ...z, trenutno: trenutno[z.vrsta], stekla: trenutno[z.vrsta] >= z.prag, fali: Math.max(0, z.prag - trenutno[z.vrsta]) }));
}
