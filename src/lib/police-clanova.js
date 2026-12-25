// Ko ima koju knjigu na polici: prikaz SAMO za administratora (odluka vlasnice 2026-12-25). Običan klijent kao prijavljeni administrator, bez novih
// prava: čitanje police i članova dozvoljavaju postojeće politike polica_bibliotekar_select (0003) i politika nad clanovi (0001).
//
// Samo čitanje, i samo ono što ekran prikazuje: član (ime, broj karte), stanje i datum čitanja. Bez utisaka, beležaka, cilja, napretka i vremena
// izmene. Izveštaj za nabavku i pregled-knjiga.js ovo ne koriste.
import { supabase } from "./supabase.js";

const PO_STRANI = 1000; // PostgREST ne vraća više od 1000 redova odjednom

async function sviRedovi(upit) {
  const svi = [];
  for (let od = 0; ; od += PO_STRANI) {
    const { data, error } = await upit().order("id").range(od, od + PO_STRANI - 1);
    if (error) throw error;
    svi.push(...(data ?? []));
    if ((data ?? []).length < PO_STRANI) return svi;
  }
}

// Aktivni članovi koji imaju knjigu na polici (isti uslov kao broj „Читалаца на полици”), po imenu.
export async function ucitajClanoveKnjige(knjigaId) {
  const redovi = await sviRedovi(() =>
    supabase.from("polica").select("id, status, datum_kraja, clan:clanovi!inner(id, ime, broj_kartice)").eq("knjiga_id", knjigaId).eq("clan.aktivan", true),
  );
  return redovi.sort((a, b) => a.clan.ime.localeCompare(b.clan.ime, "sr"));
}

// Cela polica jednog člana, po naslovu.
export async function ucitajKnjigeClana(clanId) {
  const redovi = await sviRedovi(() => supabase.from("polica").select("id, status, datum_kraja, knjiga:knjige!inner(id, naslov, autor)").eq("clan_id", clanId));
  return redovi.sort((a, b) => a.knjiga.naslov.localeCompare(b.knjiga.naslov, "sr"));
}
