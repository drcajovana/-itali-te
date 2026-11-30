// Upisuje knjige iz COBISS dnevnika pozajmica (xlsx jednog člana) na NJEGOVU policu kao „Pročitano", bez datuma čitanja. Samo na zahtev tog člana.
//
//   npm run admin:uvezi-policu -- --dnevnik="C:\Users\PC\Downloads\export.xlsx" --izbor=uvoz/moja-polica-za-pregled.csv           probno
//   npm run admin:uvezi-policu -- --dnevnik=... --izbor=... --upisi                                                               upis
//
// Nalog se NE bira: uzima se onaj čiji je broj kartice u dnevniku, pa dnevnik ne može da završi na tuđoj polici. --izbor je spisak sa
// kolonama „citala (da/ne)" (prva) i „COBISS ID"; bez njega se uzimaju knjige nošene kući. Ono što je već na polici se ne menja.
// Koristi servisni ključ (kao ostale admin skripte). Pravila su u scripts/polica-iz-dnevnika.mjs, vidi docs/uvoz-police.md.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { parsirajCsv, indeksiKolona, urediRedPremaZaglavlju } from "../src/lib/uvoz-fonda.js";
import { danas } from "../src/lib/polica-logika.js";
import { redoviIzXlsx } from "./cobiss-izvoz.mjs";
import { raspakujZip } from "./xlsx-zip.mjs";
import { indeksirajKnjige, izaberi, izborIzCsv, knjigeIzDnevnika, nadjiKnjigu, planPolice, redPolice } from "./polica-iz-dnevnika.mjs";

const URL_ = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !SERVICE) {
  console.error("Nedostaju VITE_SUPABASE_URL i/ili SUPABASE_SERVICE_ROLE_KEY u .env");
  process.exit(2);
}
const bezTajni = (t) => String(t ?? "").split(SERVICE).join("***");
const vrednost = (ime) => process.argv.find((a) => a.startsWith(`--${ime}=`))?.slice(ime.length + 3);
const DNEVNIK = vrednost("dnevnik");
const IZBOR = vrednost("izbor");
const UPISI = process.argv.includes("--upisi");
if (!DNEVNIK || !existsSync(DNEVNIK) || (IZBOR && !existsSync(IZBOR))) {
  console.error('Upotreba: npm run admin:uvezi-policu -- --dnevnik="putanja\\do\\dnevnika.xlsx" [--izbor=spisak.csv] [--upisi]  (fajlovi moraju postojati)');
  process.exit(2);
}
const S = createClient(URL_, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

// COBISS ID → knjiga iz CSV-ova uvoza fonda (lokalni, van GitHub-a); u bazi se COBISS ID ne čuva.
function ucitajCsvove() {
  const poId = new Map();
  for (const dir of ["uvoz/zanrovi", "uvoz"]) {
    if (!existsSync(dir)) continue;
    for (const fajl of readdirSync(dir).filter((x) => /^fond.*\.csv$/.test(x))) {
      const redovi = parsirajCsv(readFileSync(`${dir}/${fajl}`, "utf8"));
      const ind = indeksiKolona(redovi[0]?.polja);
      if (ind.greska) continue;
      for (const r of redovi.slice(1)) {
        const u = urediRedPremaZaglavlju(r, redovi[0].polja.length, ind);
        if (u.ok && u.knjiga.cobiss_id && !poId.has(u.knjiga.cobiss_id)) poId.set(u.knjiga.cobiss_id, u.knjiga);
      }
    }
  }
  return poId;
}

async function sveIz(tabela, kolone, uslov) {
  const sve = [];
  for (let od = 0; ; od += 1000) {
    const { data, error } = await uslov(S.from(tabela).select(kolone)).order("id").range(od, od + 999);
    if (error) throw new Error(`čitanje (${tabela}): ${error.message}`);
    sve.push(...data);
    if (data.length < 1000) return sve;
  }
}

const opis = ({ knjiga, kako }) => `${String(knjiga.naslov).slice(0, 55)} | ${knjiga.autor ?? "—"}${kako === "COBISS ID" ? "" : ` | poklapanje: ${kako}`}`;

async function main() {
  console.log(`Uvoz police — projekat: ${new URL(URL_).host}`);
  console.log(`Režim: ${UPISI ? "UPISUJE SE (--upisi)" : "PROBNO (ništa se ne upisuje)"}`);

  const zip = raspakujZip(readFileSync(DNEVNIK));
  const list = zip.get("xl/worksheets/sheet1.xml");
  if (!list) throw new Error("u xlsx-u nema prvog lista");
  const d = knjigeIzDnevnika(redoviIzXlsx(zip.get("xl/sharedStrings.xml")?.() ?? "", list()), danas());
  if (d.greska) throw new Error(d.greska);

  const { data: clanovi, error } = await S.from("clanovi").select("id, ime, aktivan, broj_kartice").eq("broj_kartice", d.kartica);
  if (error) throw new Error(`čitanje naloga: ${error.message}`);
  if (clanovi.length !== 1) throw new Error(`nema naloga sa brojem kartice iz dnevnika (${d.kartica})`);
  const clan = clanovi[0];
  if (!clan.aktivan) throw new Error("nalog sa tim brojem kartice nije aktivan");
  console.log(`Nalog iz dnevnika: ${clan.ime} (kartica ${clan.broj_kartice})`);

  let izbor = null;
  if (IZBOR) {
    izbor = izborIzCsv(readFileSync(IZBOR, "utf8"));
    if (izbor.greska) throw new Error(izbor.greska);
  }
  const izabrane = izaberi(d.knjige, izbor?.da ?? null);
  console.log(`Knjiga u dnevniku: ${d.knjige.length}; izabrano: ${izabrane.length} (${IZBOR ? `sa „da" u spisku ${IZBOR}` : "nošene kući"})`);
  if (izbor?.nejasno.length) console.log(`   bez „da" i bez „ne" (NE uvoze se): ${izbor.nejasno.length}`);

  const csv = ucitajCsvove();
  const indeks = indeksirajKnjige(await sveIz("knjige", "id, naslov, autor, godina, isbn", (u) => u.is("spojena_sa_id", null)));
  const nadjene = [];
  const nenadjene = [];
  for (const stavka of izabrane) {
    const r = nadjiKnjigu(stavka, csv.get(stavka.cobissId), indeks);
    if (r.knjiga) nadjene.push({ stavka, knjiga: r.knjiga, kako: r.kako });
    else nenadjene.push({ stavka, razlog: r.razlog });
  }
  const naPolici = async () => new Set((await sveIz("polica", "id, knjiga_id", (u) => u.eq("clan_id", clan.id))).map((x) => x.knjiga_id));
  const plan = planPolice(nadjene, await naPolici());

  console.log(`\n── Dodaje se na policu kao „Pročitano" (${plan.nove.length})`);
  for (const x of plan.nove) console.log(`   ${opis(x)}${x.stavka.jos ? " | rok još nije istekao (možda je i dalje kod vas)" : ""}`);
  console.log(`\n── Već na polici, ne menja se (${plan.vecTu.length})`);
  for (const x of plan.vecTu) console.log(`   ${opis(x)}`);
  console.log(`\n── Nije nađeno, ne dodaje se (${nenadjene.length})`);
  for (const { stavka, razlog } of nenadjene) console.log(`   ${stavka.cobissId} | ${stavka.naslov} | ${razlog}`);

  if (!UPISI) {
    console.log("\nPROBNI REŽIM: ništa nije upisano. Za upis pokrenite sa --upisi.");
    return 0;
  }
  if (!plan.nove.length) {
    console.log("\nNema šta da se upiše.");
    return 0;
  }
  const { error: e2 } = await S.from("polica").insert(plan.nove.map((x) => redPolice(clan.id, x)));
  if (e2) throw new Error(`upis: ${e2.message}`);
  const ostalo = planPolice(nadjene, await naPolici()).nove.length;
  console.log(`\nUpisano: ${plan.nove.length}. Kontrola: ostalo za upis ${ostalo}.`);
  return ostalo === 0 ? 0 : 1;
}

try {
  process.exitCode = await main();
} catch (e) {
  console.error(`Greška: ${bezTajni(e?.message ?? e)}`);
  process.exitCode = 1;
}
