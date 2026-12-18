// Upiti za blok „Шта да читам следеће" (običan klijent, kao prijavljeni član: RLS važi). Čita se samo katalog (knjige) i sopstvena polica
// koju ekran već ima; nijedan upit ne dira police, utiske ni podatke drugih članova. Pravila izbora su u sledece-logika.js.
import { izaberiAutore, izaberiZanrove, pocetakProzora, POSLEDNJIH_PROCITANIH, promesaj, sastaviGrupe, skoroProcitane } from "./sledece-logika.js";
import { supabase } from "./supabase.js";

const KOLONE = "id, naslov, autor, isbn, korice_url, korice_izvor";
const DOVOLJNO = 30; // više od onoga što se prikazuje, jer se knjige sa moje police izbacuju posle upita

const uFondu = () => supabase.from("knjige").select(KOLONE).eq("u_fondu", true).is("spojena_sa_id", null);

const sZanrom = (q, zanr) => q.eq("u_fondu", true).is("spojena_sa_id", null).contains("zanrovi", [zanr]).not("korice_url", "is", null);
const saAutorom = (q, autor) => q.eq("u_fondu", true).is("spojena_sa_id", null).eq("autor", autor);

// Prozor od DOVOLJNO knjiga na nasumičnom mestu u spisku (po id-u, koji je sam po sebi nasumičan). `suzi(q)` dodaje uslove
// (žanr, autor) i isti se primenjuje na brojanje i na čitanje.
async function nasumicno(suzi) {
  const { count, error } = await suzi(supabase.from("knjige").select("id", { count: "exact", head: true }));
  if (error) throw error;
  const od = pocetakProzora(count ?? 0, DOVOLJNO);
  const { data, error: e2 } = await suzi(supabase.from("knjige").select(KOLONE)).order("id").range(od, od + DOVOLJNO - 1);
  if (e2) throw e2;
  return data ?? [];
}

// `redovi`: moja polica (kako je vraća ucitajPolicu). Vraća grupe { vrsta, naziv, knjige } (prazno ako nema šta da se predloži).
export async function ucitajSledece(redovi) {
  const procitane = skoroProcitane(redovi, POSLEDNJIH_PROCITANIH);
  const izbaci = new Set((redovi ?? []).map((r) => r.knjiga?.id).filter(Boolean));

  let zanrovi = [];
  if (procitane.length) {
    const { data, error } = await supabase.from("knjige").select("id, zanrovi").in("id", procitane.map((r) => r.knjiga.id));
    if (error) throw error;
    const poId = new Map((data ?? []).map((k) => [k.id, k.zanrovi ?? []]));
    zanrovi = izaberiZanrove(procitane.map((r) => poId.get(r.knjiga.id) ?? []));
  }
  const autori = izaberiAutore(procitane.map((r) => r.knjiga.autor));

  const odgovor = async (q) => {
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  };
  const [poAutoru, poZanru] = await Promise.all([
    // autor: nasumičan izbor njegovih knjiga (ne uvek najnovije), da se isti naslovi ne ponavljaju iz posete u posetu
    Promise.all(autori.map(async (autor) => ({ autor, knjige: promesaj(await nasumicno((q) => saAutorom(q, autor))) }))),
    // žanr: nasumičan izbor (da ne budu samo najnovije knjige), samo knjige sa sačuvanom koricom, da blok ne bude pun pločica bez slike
    Promise.all(zanrovi.map(async (zanr) => ({ zanr, knjige: promesaj(await nasumicno((q) => sZanrom(q, zanr))) }))),
  ]);

  const grupe = sastaviGrupe({ poAutoru, poZanru }, izbaci);
  if (grupe.length) return grupe;
  // nema ni autora ni žanra za predlog (nema pročitanih knjiga ili je sve već na polici): ono što je novo u fondu
  const novo = await odgovor(uFondu().not("korice_url", "is", null).order("kreirana", { ascending: false }).limit(DOVOLJNO));
  return sastaviGrupe({ novo }, izbaci);
}
