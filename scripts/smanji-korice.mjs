// Smanjuje korice koje su već u Storage-u (bucket „korice"): slike preuzete sa linka ili od izdavača se čuvaju onakve kakve su stigle
// (do 1.5 MB), a fotografije bibliotekara su već smanjene u pregledaču (600 px, webp). Ovde se sve što je preveliko pretvara u webp,
// najviše 600 x 900 px, kvalitet 80.
//
//   npm run admin:smanji-korice                  probno (podrazumevano): računa koliko bi se uštedelo, ništa ne upisuje
//   npm run admin:smanji-korice -- --upisi       upisuje: nova slika, pa korice_url, pa brisanje stare
//   --prag=150                                   slike do ovoliko KB (i do 600 px širine, već webp) se ne diraju
//   --limit=20                                   samo prvih 20 koje treba smanjiti
//
// Paket `sharp` nije zavisnost projekta (ne ide u bandl ni na Vercel). Pre prvog pokretanja: npm install --no-save sharp
// Redosled je bezbedan: stara slika se briše tek kad je korice_url uspešno prebačen na novu; ako je knjiga u međuvremenu dobila
// drugu koricu, nova slika se odbacuje i ništa se ne menja. Ime nove slike je uvek novo (vreme), pa se keš ne meša.

import { createClient } from "@supabase/supabase-js";
import { BUCKET_KORICE, putanjaIzAdrese, putanjaKorice } from "../src/lib/korica-slika.js";

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.error("Nedostaje paket sharp. Pokrenite: npm install --no-save sharp");
  process.exit(2);
}

const URL_ = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !SERVICE) {
  console.error("Nedostaju VITE_SUPABASE_URL i/ili SUPABASE_SERVICE_ROLE_KEY u .env");
  process.exit(2);
}

const arg = (ime) => process.argv.find((a) => a === `--${ime}` || a.startsWith(`--${ime}=`));
const vrednost = (ime, p = null) => (arg(ime)?.includes("=") ? arg(ime).slice(arg(ime).indexOf("=") + 1) : p);
const UPISI = Boolean(arg("upisi"));
const PRAG = Math.max(1, Number(vrednost("prag", 150))) * 1024;
const LIMIT = vrednost("limit") ? Math.max(1, Number(vrednost("limit"))) : null;
const NAJVISE = { sirina: 600, visina: 900 };

const S = createClient(URL_, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const skladiste = S.storage.from(BUCKET_KORICE);
const kb = (b) => `${Math.round(b / 1024)} KB`;
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`;

const prefiks = skladiste.getPublicUrl("x/y").data.publicUrl.slice(0, -"x/y".length);

// sve knjige sa našom koricom (strane po 500)
async function ucitajKnjige() {
  const sve = [];
  for (let od = 0; ; od += 500) {
    const { data, error } = await S.from("knjige").select("id, korice_url").not("korice_url", "is", null).like("korice_url", `${prefiks}%`).order("id").range(od, od + 499);
    if (error) throw error;
    sve.push(...data);
    if (data.length < 500) return sve;
  }
}

const knjige = await ucitajKnjige();
console.log(`${UPISI ? "UPIS" : "PROBNO"}: ${knjige.length} knjiga sa koricom u našem Storage-u.\n`);

let obradjeno = 0, smanjeno = 0, preskoceno = 0, greske = 0, pre = 0, posle = 0;
for (const k of knjige) {
  if (LIMIT && smanjeno >= LIMIT) break;
  const staro = putanjaIzAdrese(k.korice_url, prefiks);
  if (!staro || !staro.startsWith(`${k.id}/`)) { preskoceno++; continue; }
  obradjeno++;
  try {
    const { data: blob, error } = await skladiste.download(staro);
    if (error) throw error;
    const ulaz = Buffer.from(await blob.arrayBuffer());
    const meta = await sharp(ulaz).metadata();
    const vecMala = ulaz.length <= PRAG && meta.format === "webp" && (meta.width ?? 0) <= NAJVISE.sirina;
    if (vecMala) { preskoceno++; continue; }

    const izlaz = await sharp(ulaz).rotate().resize({ width: NAJVISE.sirina, height: NAJVISE.visina, fit: "inside", withoutEnlargement: true }).webp({ quality: 80, effort: 5 }).toBuffer();
    if (izlaz.length >= ulaz.length * 0.9) { preskoceno++; continue; } // nema prave uštede

    pre += ulaz.length;
    posle += izlaz.length;
    smanjeno++;
    console.log(`${k.id}  ${kb(ulaz.length)} (${meta.width}x${meta.height} ${meta.format}) -> ${kb(izlaz.length)}`);
    if (!UPISI) continue;

    const novo = putanjaKorice(k.id, Date.now(), "image/webp");
    const { error: e1 } = await skladiste.upload(novo, izlaz, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
    if (e1) throw e1;
    const novaAdresa = skladiste.getPublicUrl(novo).data.publicUrl;
    // samo ako se korica knjige u međuvremenu nije promenila
    const { data: red, error: e2 } = await S.from("knjige").update({ korice_url: novaAdresa }).eq("id", k.id).eq("korice_url", k.korice_url).select("id");
    if (e2 || !red?.length) {
      await skladiste.remove([novo]);
      throw e2 ?? new Error("korica je u međuvremenu promenjena, preskočeno");
    }
    await skladiste.remove([staro]);
  } catch (e) {
    greske++;
    console.error(`GREŠKA ${k.id}: ${e?.message ?? e}`);
  }
}

console.log(`\nPregledano ${obradjeno}, ${UPISI ? "smanjeno" : "za smanjivanje"} ${smanjeno}, preskočeno ${preskoceno}, grešaka ${greske}.`);
console.log(`Veličina tih slika: ${mb(pre)} -> ${mb(posle)} (ušteda ${mb(pre - posle)}).`);
if (!UPISI && smanjeno) console.log("Ništa nije upisano. Za upis dodajte --upisi.");
process.exitCode = greske ? 1 : 0;
