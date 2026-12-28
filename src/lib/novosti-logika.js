// Dnevni pregled za Duet (api/novosti.js): koji dan i kako glasi tekst. Čist modul, bez mreže i baze.
// Pregled je JAVAN. Ispisuju se samo polja nabrojana ovde; sve drugo što baza vrati (i broj novih članova i prijava) se ne prikazuje.
import { tekst } from "./tekst.js";

const DAN = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade", year: "numeric", month: "2-digit", day: "2-digit" });

// Jučerašnji dan po beogradskom vremenu, kao YYYY-MM-DD
export function jucerasnjiDan(sada = new Date()) {
  const d = new Date(`${DAN.format(sada)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const broj = (x) => (Number.isInteger(x) && x > 0 ? x : 0);
const niz = (x) => (Array.isArray(x) ? x : []);
// naslov upisuje član, a stranica je javna: bez linkova i novih redova
const cist = (x) => String(x ?? "").replace(/(https?:\/\/|www\.)\S*/gi, "").replace(/\s+/g, " ").trim();
const BROJACI = ["novo_na_policama", "procitano", "novi_utisci"];

export const imaPromena = (p) => BROJACI.some((k) => broj(p?.[k]) > 0) || broj(p?.van_fonda_ukupno) > 0;

function knjiga(k) {
  const autor = cist(k?.autor);
  return `„${cist(k?.naslov)}”${autor && autor !== "—" ? `, ${autor}` : ""}`;
}

// „(у фонду 10, није у фонду 2)"; bez migracije 0039 tih brojeva nema, pa se ne ispisuje ništa
function fond(p) {
  if (!Number.isInteger(p.novo_iz_fonda) || !Number.isInteger(p.novo_van_fonda)) return "";
  return ` (${tekst.novosti.fond.replace("{iz}", p.novo_iz_fonda).replace("{van}", p.novo_van_fonda)})`;
}

// Ishod provere fonda (api/novosti.js): `mozda` je slična knjiga iz fonda, null kad je nema, undefined kad provera nije uspela.
function ishodProvere({ mozda }) {
  const T = tekst.novosti;
  if (mozda === undefined) return T.bezProvere;
  return mozda ? `${T.mozda} ${knjiga(mozda)}` : T.nemaUFondu;
}

export function tekstNovosti(p) {
  const T = tekst.novosti;
  const [g, m, d] = String(p?.dan ?? "").split("-");
  const redovi = [`${T.naslov} ${Number(d)}. ${Number(m)}. ${g}.`];
  if (!imaPromena(p)) return `${[...redovi, T.nemaPromena].join("\n")}\n`;

  redovi.push(T.imaPromena, "");
  for (const k of BROJACI) if (broj(p[k])) redovi.push(`${T.brojaci[k]}: ${p[k]}${k === "novo_na_policama" ? fond(p) : ""}`);
  const trazene = niz(p.trazene);
  if (trazene.length) redovi.push("", `${T.trazene}:`, ...trazene.map((k) => `- ${knjiga(k)} (${broj(k?.citalaca)})`));
  const van = niz(p.van_fonda);
  if (van.length) {
    redovi.push("", `${T.vanFonda} (${broj(p.van_fonda_ukupno)}):`, ...van.map((k) => `- ${knjiga(k)}: ${ishodProvere(k)}`));
    const jos = broj(p.van_fonda_ukupno) - van.length;
    if (jos > 0) redovi.push(`- ${T.jos} ${jos}`);
  }
  return `${redovi.join("\n")}\n`;
}
