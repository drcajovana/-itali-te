// Čista logika police i utisaka (bez Supabase klijenta), da je test:api proverava bez mreže.
// Upiti ka bazi su u polica.js; ovde su samo pravila: prelaz stanja, napredak, ocena, utisak.
//
// Šta štiti baza, a šta je samo udobnost: vidljivost utisaka i police je u RLS-u. Ovde nema
// nikakvog filtriranja po tome ko sme šta da vidi.

export const STANJA = ["citam", "procitano", "zelim"];
export const VIDLJIVOSTI = ["javno", "prijatelji", "samo_ja"];
export const NAJDUZI_UTISAK = 3000;

// Današnji datum u lokalnom vremenu (YYYY-MM-DD). toISOString() daje UTC, pa bi posle ponoći po
// srpskom vremenu upisao jučerašnji datum.
export function danas(d = new Date()) {
  const dvocifreno = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dvocifreno(d.getMonth() + 1)}-${dvocifreno(d.getDate())}`;
}

// Polja police koja se menjaju kad član promeni stanje knjige. `red` je postojeći red police
// (ili null kad knjige još nema na polici).
//   zelim:     samo stanje; datum kraja se briše; datum početka i napredak ostaju
//   citam:     datum početka je prvi dan čitanja (već postojeći se čuva); datum kraja se briše;
//              ko ponovo počne pročitanu knjigu kreće od 0%
//   procitano: datum kraja je danas; napredak je 100; datum početka se ne izmišlja
export function promenaStanja(red, novo, dan = danas()) {
  if (!STANJA.includes(novo)) throw new Error(`nepoznato stanje: ${novo}`);
  if (novo === "zelim") return { status: "zelim", datum_kraja: null };
  if (novo === "citam") {
    return {
      status: "citam",
      datum_pocetka: red?.datum_pocetka ?? dan,
      datum_kraja: null,
      napredak: red?.status === "procitano" ? 0 : (red?.napredak ?? 0),
      ...(red?.status === "procitano" ? { strana: null } : {}), // broj strana izdanja ostaje
    };
  }
  return { status: "procitano", datum_kraja: dan, napredak: 100 };
}

// Napredak koji je član uneo: ceo broj od 0 do 100, inače null.
export function uredjenNapredak(v) {
  if (typeof v === "string" && !/^\d{1,3}$/.test(v.trim())) return null;
  const n = typeof v === "string" ? Number(v) : v;
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
}

export const NAJVISE_STRANA = 10000; // ista granica je u bazi (0032)

// Broj strane iz polja forme ili iz reda: ceo broj od `najmanje` do NAJVISE_STRANA, inače null.
export function brojStrane(v, najmanje = 0) {
  const t = String(v ?? "").trim();
  if (!/^\d{1,5}$/.test(t)) return null;
  const n = Number(t);
  return n >= najmanje && n <= NAJVISE_STRANA ? n : null;
}

// Procenat iz srazmere strana (strana na kojoj je / koliko ih knjiga ima), zaokružen naniže; null ako brojevi nisu upotrebljivi.
export function procenatStrana(strana, ukupno) {
  const s = brojStrane(strana);
  const u = brojStrane(ukupno, 1);
  return s === null || u === null || s > u ? null : Math.floor((s * 100) / u);
}

// Šta se čuva kad član upiše stranu: { ok: true, polja } ili { ok: false, razlog: "ukupno" | "strana" | "preko" }.
// Procenat se zaokružuje naniže, pa 100 piše tek na poslednjoj strani.
export function unosStrane(strana, ukupno) {
  const u = brojStrane(ukupno, 1);
  if (u === null) return { ok: false, razlog: "ukupno" };
  const s = brojStrane(strana);
  if (s === null) return { ok: false, razlog: "strana" };
  if (s > u) return { ok: false, razlog: "preko" };
  return { ok: true, polja: { strana: s, ukupno_strana: u, napredak: procenatStrana(s, u) } };
}

// Napredak za prikaz: procitano je uvek 100, zelim je 0, citam se računa iz upisanih strana, a bez njih je ono što piše u redu.
export function prikazaniNapredak(red) {
  if (!red) return 0;
  if (red.status === "procitano") return 100;
  if (red.status === "zelim") return 0;
  return procenatStrana(red.strana, red.ukupno_strana) ?? uredjenNapredak(red.napredak) ?? 0;
}

// Redovi police po stanju, najskorije izmenjeni prvo.
// Redosled na polici: prvo knjige kojima čitalac nije određivao mesto (nove, najnovije gore), pa one sa redosledom (0033) po broju.
export function uporediRedove(a, b) {
  const x = a.redosled ?? null;
  const y = b.redosled ?? null;
  if (x == null && y != null) return -1;
  if (x != null && y == null) return 1;
  if (x != null && y != null && x !== y) return x - y;
  return uporediPoVremenu(a, b);
}

// Po vremenu izmene, najskorije prvo: poredak koji vide drugi (povezani čitaoci); ručni redosled je samo za vlasnika police.
export function uporediPoVremenu(a, b) {
  return String(b.izmenjeno ?? "").localeCompare(String(a.izmenjeno ?? ""));
}

// `rucniRedosled: false` ignoriše redosled koji je vlasnik odredio (tuđa polica na profilu čitaoca).
export function grupisiPolicu(redovi, { rucniRedosled = true } = {}) {
  const grupe = { citam: [], procitano: [], zelim: [] };
  for (const r of [...(redovi ?? [])].sort(rucniRedosled ? uporediRedove : uporediPoVremenu)) if (grupe[r.status]) grupe[r.status].push(r);
  return grupe;
}

// Premesta element sa mesta `od` na mesto `ka` (0-based); vraća nov niz, ulazni se ne menja.
export function premesti(niz, od, ka) {
  if (!Number.isInteger(od) || !Number.isInteger(ka) || od < 0 || ka < 0 || od >= niz.length || ka >= niz.length) return niz;
  const kopija = [...niz];
  const [red] = kopija.splice(od, 1);
  kopija.splice(ka, 0, red);
  return kopija;
}

// Šta treba upisati da bi grupa imala dati poredak: [{ id, redosled }] (1..n), samo za redove čije se mesto razlikuje od upisanog.
export function promeneRedosleda(poredak) {
  const promene = [];
  poredak.forEach((r, i) => {
    if (r.redosled !== i + 1) promene.push({ id: r.id, redosled: i + 1 });
  });
  return promene;
}

// Koja kartica je otvorena na početku: prva koja nije prazna (Čitam, Želim, Pročitano), inače „citam".
export function podrazumevanaKartica(grupe) {
  return ["citam", "zelim", "procitano"].find((s) => grupe[s]?.length) ?? "citam";
}

// Prosečna ocena za prikaz („8,3"); null kad nema ocena.
export function prosecnaOcena(red) {
  if (!red || !(Number(red.broj_ocena) > 0) || red.prosecna_ocena == null) return null;
  return String(Number(red.prosecna_ocena).toFixed(1)).replace(".", ",");
}

// Utisak iz forme → red za upis, ili { ok: false, polje, razlog }. Isto pravilo kao ograničenje
// utisci_bar_nesto u bazi: ocena ili tekst mora da postoji.
export function urediUtisak(unos) {
  const ocena = unos?.ocena === "" || unos?.ocena == null ? null : Number(unos.ocena);
  if (ocena !== null && !(Number.isInteger(ocena) && ocena >= 1 && ocena <= 10)) return { ok: false, polje: "ocena", razlog: "neispravno" };
  const tekst = String(unos?.tekst ?? "").replace(/\r\n/g, "\n").trim();
  if (tekst.length > NAJDUZI_UTISAK) return { ok: false, polje: "tekst", razlog: "predugo" };
  if (ocena === null && !tekst) return { ok: false, polje: "ocena", razlog: "prazno" };
  const vidljivost = unos?.vidljivost ?? "javno";
  if (!VIDLJIVOSTI.includes(vidljivost)) return { ok: false, polje: "vidljivost", razlog: "neispravno" };
  return { ok: true, red: { ocena, tekst: tekst || null, vidljivost, spojler: Boolean(unos?.spojler) && Boolean(tekst) } };
}

// Početne vrednosti forme za utisak iz postojećeg reda (ili prazne).
export const formaUtiska = (utisak) => ({
  ocena: utisak?.ocena ?? "",
  tekst: utisak?.tekst ?? "",
  vidljivost: utisak?.vidljivost ?? "javno",
  spojler: Boolean(utisak?.spojler),
});

// „2026-10-20" → „20. 10. 2026." (datum kako se piše kod nas); neispravan ulaz se vraća kakav jeste.
export function formatDatum(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  return m ? `${Number(m[3])}. ${Number(m[2])}. ${m[1]}.` : String(iso ?? "");
}

// Doba dana za pozdrav: „jutro" (5–11 h), „dan" (12–17 h), „vece" (ostalo).
export function dobaDana(d = new Date()) {
  const sat = d.getHours();
  return sat >= 5 && sat < 12 ? "jutro" : sat >= 12 && sat < 18 ? "dan" : "vece";
}

// Oblik množine za broj: „nula", „jedan" (1, 21...), „paukal" (2–4, 22–24...), „mnogo" (ostalo).
// Isto pravilo kao primeraka() u unos-knjiga.js, ali vraća ključ za tekst.js.
export function oblikBroja(n) {
  if (n === 0) return "nula";
  const poslednja = n % 10;
  const poslednje2 = n % 100;
  if (poslednja === 1 && poslednje2 !== 11) return "jedan";
  if (poslednja >= 2 && poslednja <= 4 && !(poslednje2 >= 12 && poslednje2 <= 14)) return "paukal";
  return "mnogo";
}
