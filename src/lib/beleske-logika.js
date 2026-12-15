// Čista logika privatnih beleški i citata uz knjigu (bez mreže), da je test:api proverava.
// Podaci i upisi su u beleske.js, ekran u components/Beleske.jsx.

export const NAJDUZA_BELESKA = 2000;
export const NAJVECA_STRANA = 99999;
export const VRSTE = ["beleska", "citat"];

// Strana je neobavezna: prazno je null, inače ceo broj od 1 do 99999. Vraća { ok, strana } (ok:false za nešto što nije broj).
export function uredjenaStrana(unos) {
  const s = String(unos ?? "").trim();
  if (s === "") return { ok: true, strana: null };
  if (!/^\d{1,5}$/.test(s)) return { ok: false, strana: null };
  const n = Number(s);
  return n >= 1 && n <= NAJVECA_STRANA ? { ok: true, strana: n } : { ok: false, strana: null };
}

// Ono što stiže iz obrasca ({ vrsta, tekst, strana }) → { vrednost } spremno za upis, ili { greska } (ključ iz tekst.beleske.greske).
export function uredjenaBeleska(forma) {
  const tekst = String(forma?.tekst ?? "").trim();
  if (!VRSTE.includes(forma?.vrsta)) return { greska: "vrsta" };
  if (tekst === "") return { greska: "prazno" };
  if (tekst.length > NAJDUZA_BELESKA) return { greska: "predugo" };
  const strana = uredjenaStrana(forma?.strana);
  if (!strana.ok) return { greska: "strana" };
  return { vrednost: { vrsta: forma.vrsta, tekst, strana: strana.strana } };
}

// Obrazac iz postojeće beleške (za izmenu) ili prazan obrazac.
export const formaBeleske = (b) => ({ vrsta: b?.vrsta ?? "beleska", tekst: b?.tekst ?? "", strana: b?.strana != null ? String(b.strana) : "" });

// Redosled na ekranu: najnovija prva (kreirano opada); pri istom vremenu stabilno po id-u.
export function poredjaneBeleske(lista) {
  return [...lista].sort((a, b) => (a.kreirano < b.kreirano ? 1 : a.kreirano > b.kreirano ? -1 : a.id < b.id ? 1 : -1));
}

// Greška baze → ključ iz tekst.beleske.greske.
export function greskaBeleske(e) {
  if (e?.message?.includes("beleske_previse")) return "previse";
  return "opste";
}
