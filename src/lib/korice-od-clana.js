// Sajtovi sa kojih se korica preuzima i kad knjigu sa linka doda ČLAN (odluka vlasnice, 2026-12-01). Samo oni sa kojih biblioteka već
// uzima korice (docs/korice-izdavaci.md); sajt koji je samo na listi za čitanje stranica (npr. carobnaknjiga.rs) NIJE ovde.
// Vrednost su dodatni domeni na kojima taj sajt drži slike. Čist JS bez uvoza: čitaju ga i aplikacija i api/korica-clana.js.
export const KORICE_OD_CLANA = {
  "laguna.rs": ["laguna.oozmi-cdn.com"],
  "delfi.rs": [],
  "vulkani.rs": [],
  "kreativnicentar.rs": [],
  "pcelica.rs": [],
  "booka.rs": [],
  "prometej.rs": [],
  "datastatus.rs": [],
  "pravoslavnarec.com": [],
  "geopoetika.com": ["geopoetika.mpanel.app"],
  "portalibris.rs": [],
};

// Adresa stranice knjige → domeni sa kojih sme da dođe slika, ili null kad se sa tog sajta korica ne preuzima.
export function domeniKoriceZaStranicu(adresa) {
  let u;
  try {
    u = new URL(adresa);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  const domen = Object.keys(KORICE_OD_CLANA).find((d) => host === d || host.endsWith(`.${d}`));
  return domen ? [domen, ...KORICE_OD_CLANA[domen]] : null;
}
