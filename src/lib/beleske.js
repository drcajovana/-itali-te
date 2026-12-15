// Privatne beleške i citati uz knjigu (migracija 0036). Čita i piše samo vlasnik (RLS); biblioteka ih ne vidi.
// Sve funkcije bacaju grešku baze; ekran je pretvara u poruku (beleske-logika.js greskaBeleske).

import { supabase } from "./supabase.js";

const POLJA = "id, vrsta, tekst, strana, kreirano, izmenjeno";

export async function ucitajBeleske(clanId, knjigaId) {
  const { data, error } = await supabase.from("beleske").select(POLJA).eq("clan_id", clanId).eq("knjiga_id", knjigaId).order("kreirano", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

// `vrednost` je rezultat uredjenaBeleska().vrednost: { vrsta, tekst, strana }.
export async function dodajBelesku(clanId, knjigaId, vrednost) {
  const { data, error } = await supabase.from("beleske").insert({ clan_id: clanId, knjiga_id: knjigaId, ...vrednost }).select(POLJA).single();
  if (error) throw error;
  return data;
}

export async function izmeniBelesku(id, vrednost) {
  const { data, error } = await supabase.from("beleske").update(vrednost).eq("id", id).select(POLJA).single();
  if (error) throw error;
  return data;
}

export async function obrisiBelesku(id) {
  const { error } = await supabase.from("beleske").delete().eq("id", id);
  if (error) throw error;
}
