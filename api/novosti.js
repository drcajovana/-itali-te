// GET /api/novosti?kljuc=<NOVOSTI_KLJUC>[&dan=juce|danas]
//
// Zbirni pregled jednog dana kao običan tekst. Čita ga vlasničin Claude Duet po rasporedu i objavljuje u svom kanalu samo kad ima promena
// (odluka vlasnice, 2026-12-25; CLAUDE.md, „Dnevni pregled za Duet”).
//
// Sadržaj izlazi iz aplikacije, pa su u njemu SAMO brojevi i naslovi knjiga: nikad ime, nadimak, broj karte, id ni tekst utiska ili prijave.
// Sastavlja ga baza (public.pregled_dana, migracije 0038 i 0039), a ovde se ispisuju samo poznata polja (src/lib/novosti-logika.js).
//
// Pristup: tajni ključ iz okruženja (NOVOSTI_KLJUC, najmanje 32 znaka), jer Duet otvara adresu i nema nalog u Čitalištu. Bez podešenog ključa
// adresa ne radi. Pogrešan ključ dobija isti odgovor kao nepostojeća adresa, pre ikakvog čitanja baze. Samo čitanje, bez keša i bez indeksiranja.
import { createHash, timingSafeEqual } from "node:crypto";
import { ApiGreska, posaljiGresku } from "./_lib/greska.js";
import { novostiKljuc } from "./_lib/okruzenje.js";
import { servisniKlijent } from "./_lib/zajednicko.js";
import { danPregleda, tekstNovosti } from "../src/lib/novosti-logika.js";
import { nadjiSlicne } from "../src/lib/provera-fonda.js";

const NAJKRACI_KLJUC = 32;
const otisak = (t) => createHash("sha256").update(t).digest();

function kljucJeIspravan(dat) {
  const pravi = novostiKljuc() ?? "";
  if (pravi.length < NAJKRACI_KLJUC || typeof dat !== "string") return false;
  return timingSafeEqual(otisak(dat), otisak(pravi));
}

// Provera fonda za naslove koje su čitaoci dodali: ima li u NAŠOJ kopiji fonda ista knjiga (npr. drugo izdanje). Po nekoliko odjednom, da baza
// ne dobije sve upite u istom trenutku. Neuspela provera ne obara pregled: uz taj naslov piše da nije uspela.
const ODJEDNOM = 4;
async function proveriFond(klijent, knjige) {
  const trazi = async (upit, najvise) => {
    const { data, error } = await klijent.rpc("trazi_knjige", { upit, najvise });
    if (error) throw error;
    return data ?? [];
  };
  const provereno = [];
  for (let i = 0; i < knjige.length; i += ODJEDNOM) {
    provereno.push(
      ...(await Promise.all(
        knjige.slice(i, i + ODJEDNOM).map(async (k) => {
          try {
            const [mozda = null] = await nadjiSlicne(trazi, k, { samoFond: true, sigurno: true });
            return { ...k, mozda };
          } catch (e) {
            console.error("provera fonda nije uspela:", e?.message ?? e);
            return k;
          }
        })
      ))
    );
  }
  return provereno;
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
    const klijent = servisniKlijent();
    const { data, error } = await klijent.rpc("pregled_dana", { p_dan: dan });
    if (error || !data) {
      console.error("pregled_dana nije uspeo:", error?.message ?? "prazan odgovor");
      throw new ApiGreska(500, "greska_servera", "Преглед није доступан.");
    }
    const vanFonda = await proveriFond(klijent, Array.isArray(data.van_fonda) ? data.van_fonda : []);
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.end(tekstNovosti({ ...data, van_fonda: vanFonda }));
  } catch (e) {
    posaljiGresku(res, e);
  }
}
