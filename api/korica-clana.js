// POST /api/korica-clana   (Authorization: Bearer <Supabase JWT člana>)
// Telo: { stranica, knjigaId }  — adresa STRANICE knjige koju je član nalepio i knjiga koju je upravo dodao
// Odgovor: { rezultati: [{ korica_url, korica_poreklo, tip, bajtova }] }
//
// Odluka vlasnice (2026-12-01): član koji doda knjigu sa linka može uz nju da dobije i koricu. Granice:
//   - samo sajtovi iz src/lib/korice-od-clana.js (stranica I slika sa tog sajta, i preusmeravanja);
//   - adresu slike NE šalje klijent: server je čita sa stranice (isti keš i parser kao api/iz-linka.js);
//   - samo knjiga koju je taj član sam uneo i koja NEMA koricu (nikad zamena);
//   - ISBN sa stranice mora da se slaže sa knjigom (bez ISBN-a: naslov);
//   - 10 zahteva na sat po članu.
// Čuvanje je isto kao za bibliotekare (_lib/sacuvaj-koricu.js); piše se kao service_role, dozvola je u ovoj funkciji.
import { ApiGreska } from "./_lib/greska.js";
import { proveriUrl } from "./_lib/bezbedan-fetch.js";
import { izKesa, KES_VERZIJA, kljucKesa, uKes } from "./_lib/kes.js";
import { izvuciIzLinka } from "./_lib/parser-knjige.js";
import { preuzmiISacuvajKoricu } from "./_lib/sacuvaj-koricu.js";
import { granicaKoriceClana, obradi, servisniKlijent } from "./_lib/zajednicko.js";
import { uIsbn13 } from "../src/lib/isbn.js";
import { domeniKoriceZaStranicu } from "../src/lib/korice-od-clana.js";
import { kljucTeksta } from "../src/lib/uvoz-fonda.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const reci = (t) => (kljucTeksta(t) ?? "").split(" ").filter(Boolean);

// Da li je stranica o toj knjizi: kad oba imaju ISBN, mora isti; inače kraći naslov mora biti početak dužeg po CELIM rečima,
// a naslov od jedne reči prolazi samo ako je jednak (da „Rat" ne pogodi „Rat i mir").
function istaKnjiga(knjiga, strana) {
  const a = uIsbn13(knjiga.isbn ?? "");
  const b = uIsbn13(strana.isbn ?? "");
  if (a && b) return a === b;
  const x = reci(knjiga.naslov);
  const y = reci(strana.naslov);
  if (!x.length || !y.length) return false;
  const [k, d] = x.length <= y.length ? [x, y] : [y, x];
  return (k.length === d.length || k.length >= 2) && k.every((r, i) => r === d[i]);
}

export default function handler(req, res) {
  return obradi(req, res, {
    ogranicenje: granicaKoriceClana,
    proveri(telo) {
      const stranica = typeof telo.stranica === "string" ? telo.stranica.trim() : "";
      if (!stranica || stranica.length > 2000) throw new ApiGreska(400, "neispravan_link", "Адреса није исправна.");
      const knjigaId = typeof telo.knjigaId === "string" ? telo.knjigaId.trim() : "";
      if (!UUID.test(knjigaId)) throw new ApiGreska(400, "neispravan_zahtev", "Књига није исправна.");
      const url = proveriUrl(stranica).href;
      const domeni = domeniKoriceZaStranicu(url);
      if (!domeni) throw new ApiGreska(422, "korica_nije_dozvoljena", "Са овог сајта се корица не преузима.");
      return { url, domeni, knjigaId };
    },
    async radi({ url, domeni, knjigaId }, clan) {
      const servis = servisniKlijent();
      const { data: knjiga, error } = await servis.from("knjige").select("id, naslov, isbn, korice_url, uneo_id").eq("id", knjigaId).maybeSingle();
      if (error) {
        console.error("čitanje knjige:", error.message);
        throw new ApiGreska(500, "greska_servera", "Читање књиге није успело.");
      }
      if (!knjiga) throw new ApiGreska(404, "knjiga_ne_postoji", "Књига не постоји.");
      if (knjiga.uneo_id !== clan.id) throw new ApiGreska(403, "nije_vasa_knjiga", "Корицу можете да додате само књизи коју сте сами уписали.");
      if (knjiga.korice_url) throw new ApiGreska(409, "vec_ima_koricu", "Књига већ има корицу.");

      const kljuc = kljucKesa(url);
      let strana = await izKesa(kljuc);
      if (strana?.kesVerzija !== KES_VERZIJA) {
        strana = await izvuciIzLinka(url);
        await uKes(kljuc, { ...strana, kesVerzija: KES_VERZIJA });
      }
      if (!strana.korica) throw new ApiGreska(422, "nema_slike", "На страници нема слике корице.");
      if (!istaKnjiga(knjiga, strana)) throw new ApiGreska(422, "druga_knjiga", "Страница није о овој књизи.");

      return [await preuzmiISacuvajKoricu(servis, knjiga, strana.korica, { lista: domeni, samoAkoNema: true })];
    },
  });
}
