// GET /api/novosti?kljuc=<NOVOSTI_KLJUC>[&dan=juce|danas]
//
// Zbirni pregled jednog dana kao običan tekst. Čita ga vlasničin Claude Duet po rasporedu i objavljuje u svom kanalu samo kad ima promena
// (odluka vlasnice, 2026-12-25; CLAUDE.md, „Dnevni pregled za Duet”).
//
// Sadržaj izlazi iz aplikacije, pa su u njemu SAMO brojevi i naslovi knjiga: nikad ime, nadimak, broj karte, id ni tekst utiska ili prijave.
// Sastavlja ga baza (public.pregled_dana, migracija 0038), a ovde se ispisuju samo poznata polja (src/lib/novosti-logika.js).
//
// Pristup: tajni ključ iz okruženja (NOVOSTI_KLJUC, najmanje 32 znaka), jer Duet otvara adresu i nema nalog u Čitalištu. Bez podešenog ključa
// adresa ne radi. Pogrešan ključ dobija isti odgovor kao nepostojeća adresa, pre ikakvog čitanja baze. Samo čitanje, bez keša i bez indeksiranja.
import { createHash, timingSafeEqual } from "node:crypto";
import { ApiGreska, posaljiGresku } from "./_lib/greska.js";
import { novostiKljuc } from "./_lib/okruzenje.js";
import { servisniKlijent } from "./_lib/zajednicko.js";
import { danPregleda, tekstNovosti } from "../src/lib/novosti-logika.js";

const NAJKRACI_KLJUC = 32;
const otisak = (t) => createHash("sha256").update(t).digest();

function kljucJeIspravan(dat) {
  const pravi = novostiKljuc() ?? "";
  if (pravi.length < NAJKRACI_KLJUC || typeof dat !== "string") return false;
  return timingSafeEqual(otisak(dat), otisak(pravi));
}

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      throw new ApiGreska(405, "metod_nije_dozvoljen", "Дозвољен је само ГЕТ.");
    }
    const upit = new URL(req.url, "http://x").searchParams;
    if (!kljucJeIspravan(upit.get("kljuc"))) throw new ApiGreska(404, "ne_postoji", "Не постоји.");

    const dan = danPregleda(upit.get("dan"));
    const { data, error } = await servisniKlijent().rpc("pregled_dana", { p_dan: dan });
    if (error || !data) {
      console.error("pregled_dana nije uspeo:", error?.message ?? "prazan odgovor");
      throw new ApiGreska(500, "greska_servera", "Преглед није доступан.");
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.end(tekstNovosti(data));
  } catch (e) {
    posaljiGresku(res, e);
  }
}
