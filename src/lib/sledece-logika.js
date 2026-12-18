// Čista logika bloka „Шта да читам следеће" (bez Supabase klijenta), da je test:api proverava bez mreže.
// Predlozi se prave samo iz kataloga (knjige) i iz ČLANOVE SOPSTVENE police: isti autor, isti žanr, a ko nema pročitanih knjiga
// dobija ono što je novo u fondu. Nikakvi podaci drugih članova se ne koriste i ne prikazuju.

export const NAJVISE_AUTORA = 2;
export const NAJVISE_ZANROVA = 2;
export const PO_GRUPI = 6;
export const ZANROVA_U_IZBORU = 5; // žanr se bira nasumično među toliko najčešćih, da ne bude uvek isti
export const PO_AUTORU_U_ZANRU = 2; // u grupi po žanru isti autor ne popunjava ceo red
export const POSLEDNJIH_PROCITANIH = 30; // iz kojih se bira autor i žanr: ukus se vidi iz onoga što je član skoro čitao

// Autor kakav je upisan u katalogu; prazan, crtica i spisak više autora (;) ne prave predlog.
export function cistAutor(autor) {
  const a = String(autor ?? "").trim();
  return a && a !== "—" && !a.includes(";") ? a : "";
}

// `redovi`: moja polica ({ status, datum_kraja, izmenjeno, knjiga }). Pročitane, najskorije prve.
export function skoroProcitane(redovi, n = POSLEDNJIH_PROCITANIH) {
  const vreme = (r) => String(r.datum_kraja ?? r.izmenjeno ?? "");
  return (redovi ?? [])
    .filter((r) => r?.status === "procitano" && r.knjiga?.id)
    .sort((a, b) => vreme(b).localeCompare(vreme(a)))
    .slice(0, n);
}

// Nasumičan redosled (Fisher-Yates) bez menjanja ulaznog niza; `slucajan` je funkcija 0 do <1 (Math.random, a u testu izmišljena).
export function promesaj(niz, slucajan = Math.random) {
  const a = [...(niz ?? [])];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(slucajan() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Razni autori iz skoro pročitanog, redom čitanja (najskoriji prvi); prazni i spisak autora se preskaču.
export function razniAutori(autori) {
  const videni = new Set();
  const spisak = [];
  for (const a of autori ?? []) {
    const c = cistAutor(a);
    if (!c || videni.has(c)) continue;
    videni.add(c);
    spisak.push(c);
  }
  return spisak;
}

// Najviše `n` autora za predlog. Biraju se NASUMIČNO među svim različitim autorima iz skoro pročitanog (ne uvek dvojica koje je član
// poslednje čitao), pa se predlozi menjaju iz posete u posetu.
export function izaberiAutore(autori, n = NAJVISE_AUTORA, slucajan = Math.random) {
  return promesaj(razniAutori(autori), slucajan).slice(0, n);
}

// `spiskovi`: žanrovi svake pročitane knjige (niz nizova). Žanrovi poređani od najčešćeg; pri istom broju prvi je onaj skorije čitan.
export function poredakZanrova(spiskovi) {
  const broj = new Map();
  for (const spisak of spiskovi ?? []) {
    for (const z of new Set((spisak ?? []).map((x) => String(x ?? "").trim()).filter(Boolean))) broj.set(z, (broj.get(z) ?? 0) + 1);
  }
  return [...broj.entries()]
    .map(([zanr, k], i) => ({ zanr, k, i }))
    .sort((a, b) => b.k - a.k || a.i - b.i)
    .map((x) => x.zanr);
}

// Najviše `n` žanrova, NASUMIČNO među `sirina` najčešćih (ne uvek ista dva).
export function izaberiZanrove(spiskovi, n = NAJVISE_ZANROVA, slucajan = Math.random, sirina = ZANROVA_U_IZBORU) {
  return promesaj(poredakZanrova(spiskovi).slice(0, sirina), slucajan).slice(0, n);
}

// Početak nasumičnog prozora od `velicina` knjiga u spisku od `ukupno` (da žanr ne daje uvek isto, a upit ostane mali).
export function pocetakProzora(ukupno, velicina, slucajan = Math.random) {
  return Math.floor(slucajan() * Math.max(1, Number(ukupno) - velicina + 1));
}

// Grupe za prikaz. `izbaci`: id-jevi knjiga koje član već ima na polici. Knjiga se pojavljuje samo u jednoj grupi.
// „novo" se prikazuje samo kad nema grupe po autoru ni po žanru.
export function sastaviGrupe({ poAutoru = [], poZanru = [], novo = [] }, izbaci = new Set(), najviseUGrupi = PO_GRUPI, poAutoruUZanru = PO_AUTORU_U_ZANRU) {
  const videno = new Set(izbaci);
  // `najviseIstog` (kad nije null): najviše toliko knjiga istog autora u jednoj grupi
  const uzmi = (knjige, najviseIstog = null) => {
    const izabrane = [];
    const brojAutora = new Map();
    for (const k of knjige ?? []) {
      if (!k?.id || videno.has(k.id)) continue;
      const a = cistAutor(k.autor);
      if (najviseIstog && a && (brojAutora.get(a) ?? 0) >= najviseIstog) continue;
      videno.add(k.id);
      if (a) brojAutora.set(a, (brojAutora.get(a) ?? 0) + 1);
      izabrane.push(k);
      if (izabrane.length === najviseUGrupi) break;
    }
    return izabrane;
  };
  const grupe = [];
  for (const { autor, knjige } of poAutoru) grupe.push({ vrsta: "autor", naziv: autor, knjige: uzmi(knjige) });
  for (const { zanr, knjige } of poZanru) grupe.push({ vrsta: "zanr", naziv: zanr, knjige: uzmi(knjige, poAutoruUZanru) });
  const sadrzajne = grupe.filter((g) => g.knjige.length > 0);
  if (sadrzajne.length) return sadrzajne;
  const nove = uzmi(novo);
  return nove.length ? [{ vrsta: "novo", naziv: "", knjige: nove }] : [];
}
