// Preuzimanje slike sa adrese i čuvanje u naš Storage kao korica knjige. Zajedničko za api/korica-iz-linka.js (bibliotekar, bilo koji javni
// domen slike) i api/korica-clana.js (član, samo domeni sajta). Ko sme i koja knjiga: odlučuje funkcija koja ga zove.
import { ApiGreska } from "./greska.js";
import { preuzmi } from "./bezbedan-fetch.js";
import { tipSlike } from "./slika.js";
import { BUCKET_KORICE, putanjaIzAdrese, putanjaKorice } from "../../src/lib/korica-slika.js";

const NAJVISE_BAJTOVA = 1_500_000;

// `knjiga` = { id, korice_url }. `lista`: dozvoljeni domeni slike (null: svaki javni). `samoAkoNema`: upiši samo dok knjiga nema koricu
// (nikad zamena). Vraća { korica_url, korica_poreklo, tip, bajtova }.
export async function preuzmiISacuvajKoricu(servis, knjiga, url, { lista = null, samoAkoNema = false } = {}) {
  let slika;
  try {
    slika = await preuzmi(url, {
      lista,
      sirovo: true,
      accept: "image/jpeg,image/png,image/webp",
      // zaglavlje samo odbacuje očigledno pogrešno; pravi tip se proverava po sadržaju
      tipovi: ["image/", "application/octet-stream", "binary/octet-stream"],
      najviseBajtova: NAJVISE_BAJTOVA,
    });
  } catch (e) {
    if (e instanceof ApiGreska && e.kod === "nije_stranica") throw new ApiGreska(422, "nije_slika", "Адреса не води до слике.");
    if (e instanceof ApiGreska && e.kod === "prevelika_stranica") throw new ApiGreska(422, "prevelika_slika", "Слика је превелика.");
    throw e;
  }

  const tip = tipSlike(slika.telo);
  if (!tip) throw new ApiGreska(422, "slika_nije_podrzana", "Дозвољене су само jpeg, png и webp слике.");

  const skladiste = servis.storage.from(BUCKET_KORICE);
  const putanja = putanjaKorice(knjiga.id, Date.now(), tip.mime);
  const { error: greskaSlanja } = await skladiste.upload(putanja, slika.telo, {
    contentType: tip.mime,
    cacheControl: "31536000", // ime je novo pri svakoj zameni
    upsert: false,
  });
  if (greskaSlanja) {
    console.error("upis u Storage:", greskaSlanja.message);
    throw new ApiGreska(String(greskaSlanja.statusCode) === "413" ? 422 : 502, String(greskaSlanja.statusCode) === "413" ? "prevelika_slika" : "cuvanje_slike_nije_uspelo", "Чување слике није успело.");
  }

  const koricaUrl = skladiste.getPublicUrl(putanja).data.publicUrl;
  let upit = servis.from("knjige").update({ korice_url: koricaUrl, korice_izvor: "preuzeto", korice_poreklo: url }).eq("id", knjiga.id);
  if (samoAkoNema) upit = upit.is("korice_url", null);
  const { data: upisano, error: greskaUpisa } = await upit.select("id").maybeSingle();
  if (greskaUpisa || !upisano) {
    if (greskaUpisa) console.error("upis korice u knjigu:", greskaUpisa.message);
    await skladiste.remove([putanja]).catch((e) => console.error("siroče u Storage-u:", putanja, e?.message));
    // bez greške baze, a bez upisanog reda: knjiga je u međuvremenu dobila koricu (dupli dodir, bibliotekar)
    if (!greskaUpisa) throw new ApiGreska(409, "vec_ima_koricu", "Књига већ има корицу.");
    throw new ApiGreska(502, "cuvanje_slike_nije_uspelo", "Чување слике није успело.");
  }

  // Stara naša slika te knjige više nije potrebna. Briše se samo ako je adresa sa NAŠEG
  // bucket-a (tačan prefiks) i iz fascikle ove knjige; tuđa adresa se nikad ne dira.
  const prefiks = koricaUrl.slice(0, koricaUrl.length - putanja.length);
  const stara = putanjaIzAdrese(knjiga.korice_url, prefiks);
  if (stara && stara !== putanja && stara.startsWith(`${knjiga.id}/`)) {
    await skladiste.remove([stara]).catch((e) => console.error("brisanje stare korice:", e?.message));
  }

  return { korica_url: koricaUrl, korica_poreklo: url, tip: tip.mime, bajtova: slika.telo.length };
}
