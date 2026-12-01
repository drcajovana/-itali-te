// POST /api/korica-iz-linka   (Authorization: Bearer <Supabase JWT člana>)
// Telo: { url, knjigaId }  — adresa SLIKE (predlog iz api/iz-linka.js) i knjiga kojoj pripada
// Odgovor: { rezultati: [{ korica_url, korica_poreklo, tip, bajtova }] }
//
// SAMO bibliotekar i administrator (uloga se čita na serveru iz tabele clanovi, ne iz zahteva).
// Preuzima sliku JEDNOM, sa istom zaštitom kao iz-linka (bezbedan-fetch.js): samo https,
// bez IP adresa, localhost-a i privatnih adresa (provera u samom DNS upitu), svako
// preusmeravanje se proverava, rok 8 s, najviše 1.5 MB. Za razliku od stranice knjige,
// domen slike NIJE ograničen listom (slike stoje na CDN-ovima koji se razlikuju od sajta).
// Pravi tip se proverava po sadržaju (jpeg, png, webp; slika.js), ne po nastavku ni po
// zaglavlju. Slika se ne menja na serveru: čuva se onakva kakva je stigla.
//
// Čuva se u Supabase Storage (bucket „korice", pod <id knjige>/<vreme>.<ekstenzija>), pa se u
// knjige upisuje korice_url (naša javna adresa), korice_izvor = 'preuzeto' i korice_poreklo
// (adresa sa koje je slika uzeta). Stara naša fotografija te knjige se briše.
// Preuzimanje i čuvanje su u _lib/sacuvaj-koricu.js; za knjigu koju je dodao član postoji api/korica-clana.js.
// Piše se kao service_role: dozvola je u ovoj funkciji, ne u politikama baze.
import { ApiGreska } from "./_lib/greska.js";
import { proveriUrl } from "./_lib/bezbedan-fetch.js";
import { lokalnoBezBaze } from "./_lib/okruzenje.js";
import { preuzmiISacuvajKoricu } from "./_lib/sacuvaj-koricu.js";
import { granicaKorice, jeBibliotekarskaUloga, obradi, servisniKlijent, ulogaClana } from "./_lib/zajednicko.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default function handler(req, res) {
  return obradi(req, res, {
    ogranicenje: granicaKorice,
    proveri(telo) {
      const url = typeof telo.url === "string" ? telo.url.trim() : "";
      if (!url || url.length > 500) throw new ApiGreska(400, "neispravan_link", "Адреса слике није исправна.");
      const knjigaId = typeof telo.knjigaId === "string" ? telo.knjigaId.trim() : "";
      if (!UUID.test(knjigaId)) throw new ApiGreska(400, "neispravan_zahtev", "Књига није исправна.");
      // https, bez korisnika, porta, IP adrese i localhost-a; bez ograničenja domenom (lista = null)
      return { url: proveriUrl(url, null).href, knjigaId };
    },
    async radi({ url, knjigaId }, clan) {
      // obradi() čita ulogu samo kad se ograničenje računa (ne i uz ZAHTEVI_BEZ_BAZE)
      if (lokalnoBezBaze() && !jeBibliotekarskaUloga(await ulogaClana(clan.id))) {
        throw new ApiGreska(403, "nije_bibliotekar", "Само библиотекар може да преузме корицу.");
      }
      const servis = servisniKlijent();

      const { data: knjiga, error: greskaCitanja } = await servis.from("knjige").select("id, korice_url").eq("id", knjigaId).maybeSingle();
      if (greskaCitanja) {
        console.error("čitanje knjige:", greskaCitanja.message);
        throw new ApiGreska(500, "greska_servera", "Читање књиге није успело.");
      }
      if (!knjiga) throw new ApiGreska(404, "knjiga_ne_postoji", "Књига не постоји.");

      return [await preuzmiISacuvajKoricu(servis, knjiga, url)];
    },
  });
}
