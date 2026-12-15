// Upiti za „Моја читалачка година" (običan klijent, kao prijavljeni član: RLS važi). Računanje je u godina-logika.js.
//
// Čita se samo SVOJE: filter po clan_id služi tome da ekran traži moje redove (RLS pokazuje i policu i utiske povezanih članova, a
// bibliotekaru sve). Cilj (public.ciljevi, 0035) vidi samo vlasnik.
import { supabase } from "./supabase.js";

// Moje pročitane knjige, moje ocene i moji ciljevi, odjednom.
export async function ucitajPregled(clanId) {
  const [polica, utisci, ciljevi] = await Promise.all([
    supabase
      .from("polica")
      .select("status, datum_kraja, ukupno_strana, knjiga:knjige(id, naslov, autor, zanrovi)")
      .eq("clan_id", clanId)
      .eq("status", "procitano"),
    supabase.from("utisci").select("knjiga_id, ocena").eq("clan_id", clanId).not("ocena", "is", null),
    supabase.from("ciljevi").select("godina, broj").eq("clan_id", clanId),
  ]);
  for (const odgovor of [polica, utisci, ciljevi]) if (odgovor.error) throw odgovor.error;
  return {
    redovi: (polica.data ?? []).filter((r) => r.knjiga),
    ocene: new Map((utisci.data ?? []).map((u) => [u.knjiga_id, u.ocena])),
    ciljevi: ciljevi.data ?? [],
  };
}

// Postavlja ili menja cilj za godinu (jedan red po članu i godini).
export async function sacuvajCilj(clanId, godina, broj) {
  const { data, error } = await supabase
    .from("ciljevi")
    .upsert({ clan_id: clanId, godina, broj }, { onConflict: "clan_id,godina" })
    .select("godina, broj")
    .single();
  if (error) throw error;
  return data;
}
