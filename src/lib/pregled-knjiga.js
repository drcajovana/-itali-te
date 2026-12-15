// Upiti ekrana „Све књиге" (bibliotekar). Običan klijent kao prijavljeni bibliotekar; sve ide kroz dve funkcije iz migracije 0024
// (public.pregled_knjiga_zbir i public.pregled_knjiga), koje vraćaju samo knjige i zbirne brojeve, bez ikakvog traga do člana.
// Ekran nikad ne čita tabele polica ni clanovi, i ne traži knjige.uneo_id.
import { parametriPregleda } from "./pregled-knjiga-logika.js";
import { supabase } from "./supabase.js";

export async function ucitajZbirKnjiga() {
  const { data, error } = await supabase.rpc("pregled_knjiga_zbir");
  if (error) throw error;
  return data?.[0] ?? null;
}

// Spisak izdavača (kljuc, naziv, broj) po ostalim aktivnim filterima (pretraga, izvor, odluka, korica, žanr, polica), ne po izabranom izdavaču.
export async function ucitajIzdavace({ upit = "", izvor = "", odluka = "", korica = "", zanr = "", polica = "" } = {}) {
  const p = parametriPregleda({ upit, izvor, odluka, korica, zanr, polica });
  const { data, error } = await supabase.rpc("pregled_knjiga_izdavaci", { p_upit: p.p_upit, p_izvor: p.p_izvor, p_odluka: p.p_odluka, p_korica: p.p_korica, p_zanr: p.p_zanr, p_polica: p.p_polica });
  if (error) throw error;
  return data ?? [];
}

// Spisak žanrova (kljuc, naziv, broj) po ostalim aktivnim filterima (pretraga, izvor, odluka, korica, izdavač), ne po izabranom žanru (migracija 0030).
export async function ucitajZanrove({ upit = "", izvor = "", odluka = "", korica = "", izdavac = "", polica = "" } = {}) {
  const p = parametriPregleda({ upit, izvor, odluka, korica, izdavac, polica });
  const { data, error } = await supabase.rpc("pregled_knjiga_zanrovi", { p_upit: p.p_upit, p_izvor: p.p_izvor, p_odluka: p.p_odluka, p_korica: p.p_korica, p_izdavac: p.p_izdavac, p_polica: p.p_polica });
  if (error) throw error;
  return data ?? [];
}

// Jedna stranica liste (najviše 50). Svaki red nosi `ukupno`: koliko knjiga odgovara filteru, na svim stranicama.
export async function ucitajStranuKnjiga(filteri) {
  const { data, error } = await supabase.rpc("pregled_knjiga", parametriPregleda(filteri));
  if (error) throw error;
  const redovi = data ?? [];
  return { redovi, ukupno: redovi.length ? Number(redovi[0].ukupno) : 0 };
}
