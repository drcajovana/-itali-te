// Slika na profilu člana (migracija 0031). Bucket NIJE javan: slika se prikazuje preko privremenog potpisanog linka,
// koji Storage daje samo onome koga politika pušta (sam član, povezani čitaoci, bibliotekari). Ovde se NE odlučuje ko
// sme da vidi. U clanovi.avatar_url stoji putanja u bucket-u (<id člana>/<ime>), ne adresa.
import { GreskaApija } from "./api.js";
import { kodGreskeSlanja } from "./korica-slika.js";
import { supabase } from "./supabase.js";

const BUCKET = "slike-clanova";
const STRANICA = 256; // kvadrat u pikselima; prikazuje se najviše kao krug od 96 px
const NAJVECI_ULAZ = 15 * 1024 * 1024;
const TRAJANJE_LINKA = 3600; // sekundi

const greska = (kod) => new GreskaApija(kod);

const uBlob = (platno, tip) => new Promise((resolve) => platno.toBlob(resolve, tip, 0.85));

// Iseca kvadrat iz sredine i smanjuje ga. Precrtavanjem na platno otpadaju i podaci o snimanju (EXIF: mesto, uređaj).
async function kvadrat(fajl) {
  if (!(fajl instanceof Blob)) throw greska("slika_neispravna");
  if (fajl.type && !fajl.type.startsWith("image/")) throw greska("slika_tip");
  if (fajl.size > NAJVECI_ULAZ) throw greska("slika_velika");
  let bitmapa;
  try {
    bitmapa = await createImageBitmap(fajl, { imageOrientation: "from-image" });
  } catch {
    throw greska("slika_neispravna");
  }
  try {
    const ivica = Math.min(bitmapa.width, bitmapa.height);
    const platno = document.createElement("canvas");
    platno.width = STRANICA;
    platno.height = STRANICA;
    const ctx = platno.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, STRANICA, STRANICA);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmapa, (bitmapa.width - ivica) / 2, (bitmapa.height - ivica) / 2, ivica, ivica, 0, 0, STRANICA, STRANICA);
    let blob = await uBlob(platno, "image/webp");
    if (!blob || blob.type !== "image/webp") blob = await uBlob(platno, "image/jpeg");
    if (!blob) throw greska("slika_neispravna");
    return blob;
  } finally {
    bitmapa.close?.();
  }
}

async function obrisiFajl(putanja) {
  if (!putanja) return;
  const { error } = await supabase.storage.from(BUCKET).remove([putanja]);
  // zaostali fajl ne smeta korisniku (niko ga više ne vidi preko profila), samo se beleži
  if (error) console.error("brisanje stare slike:", error.message);
}

async function upisiPutanju(clanId, putanja) {
  const { data, error } = await supabase.from("clanovi").update({ avatar_url: putanja }).eq("id", clanId).select("id").maybeSingle();
  if (error || !data) throw greska("nije_sacuvano");
}

// Član postavlja svoju sliku: smanjenje, slanje novog fajla, upis putanje, brisanje starog.
export async function postaviSliku(clanId, fajl, staraPutanja) {
  const blob = await kvadrat(fajl);
  const putanja = `${clanId}/${Date.now()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(putanja, blob, { contentType: blob.type, upsert: false });
  if (error) throw greska(kodGreskeSlanja(error));
  try {
    await upisiPutanju(clanId, putanja);
  } catch (e) {
    await obrisiFajl(putanja);
    throw e;
  }
  await obrisiFajl(staraPutanja);
}

// Uklanjanje: svoje slike (član) ili tuđe (bibliotekar, administrator). Prvo profil, pa fajl.
export async function ukloniSliku(clanId, putanja) {
  await upisiPutanju(clanId, null);
  await obrisiFajl(putanja);
}

// Potpisani linkovi se pamte samo u memoriji, nešto kraće nego što važe.
const linkovi = new Map(); // putanja → { do, obecanje }

export function adresaSlike(putanja) {
  const zapamcen = linkovi.get(putanja);
  if (zapamcen && zapamcen.do > Date.now()) return zapamcen.obecanje;
  const obecanje = supabase.storage
    .from(BUCKET)
    .createSignedUrl(putanja, TRAJANJE_LINKA)
    .then(({ data }) => {
      if (!data?.signedUrl) linkovi.delete(putanja);
      return data?.signedUrl ?? null;
    })
    .catch(() => {
      linkovi.delete(putanja);
      return null;
    });
  linkovi.set(putanja, { do: Date.now() + (TRAJANJE_LINKA - 300) * 1000, obecanje });
  return obecanje;
}

export const zaboraviLinkove = () => linkovi.clear();
