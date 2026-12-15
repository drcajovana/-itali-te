// Upiti ekrana „Набавка". Običan klijent kao prijavljeni bibliotekar: izveštaj čita pogled
// izvestaj_za_nabavku (samo brojevi, redove vidi samo bibliotekar/administrator, migracija 0020);
// odluku upisuje običan UPDATE knjige (RLS knjige_update_bibliotekar). Ni polica, ni clanovi se ovde ne čitaju.
import { GreskaApija } from "./api.js";
import { supabase } from "./supabase.js";

export async function ucitajNabavku() {
  const { data, error } = await supabase
    .from("izvestaj_za_nabavku")
    .select("id, naslov, autor, izdavac, isbn, korice_url, korice_izvor, u_fondu, odluka, odluka_postavljena, odluka_datum, zele, citaju_ili_procitali")
    .order("zele", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

// odluka: 'imamo' | 'nabavljamo' | 'ne_nabavljamo' | null (bez odluke). Datum postavlja okidač u bazi.
export async function postaviOdluku(knjigaId, odluka) {
  const { data, error } = await supabase.from("knjige").update({ odluka_nabavke: odluka }).eq("id", knjigaId).select("id, odluka_nabavke, odluka_datum, u_fondu").maybeSingle();
  if (error) throw error;
  if (!data) throw new GreskaApija("nema_dozvole");
  return data;
}

// Trenutni podaci jedne knjige za dopunu (pogled za nabavku ne nosi godinu ni stanje korice). Običan klijent, čitanje knjiga je dozvoljeno prijavljenima.
export async function ucitajPodatkeKnjige(knjigaId) {
  const { data, error } = await supabase.from("knjige").select("id, izdavac, godina, korice_url, korice_izvor").eq("id", knjigaId).maybeSingle();
  if (error) throw error;
  if (!data) throw new GreskaApija("nema_dozvole");
  return data;
}

// Dopuna posle provere: izdavač i godina (podaci iz urediDopunu), a uz njih, ako je izabrana, i odluka. Sve u JEDNOJ izmeni reda;
// odluku i datum obrađuje okidač u bazi (0020): „imamo" stavlja knjigu u fond, „nabavljamo" je vadi iz fonda. Ne dira naslov, autora ni ISBN.
export async function dopuniKnjigu(knjigaId, podaci, odluka = null) {
  const izmena = { izdavac: podaci.izdavac, godina: podaci.godina };
  if (odluka) izmena.odluka_nabavke = odluka;
  const { data, error } = await supabase.from("knjige").update(izmena).eq("id", knjigaId).select("id, izdavac, godina, odluka_nabavke, odluka_datum, u_fondu, korice_url, korice_izvor").maybeSingle();
  if (error) throw error;
  if (!data) throw new GreskaApija("nema_dozvole");
  return data;
}
