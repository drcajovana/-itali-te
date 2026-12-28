// GET /api/novosti
//
// JAVAN zbirni pregled jučerašnjeg dana kao običan tekst. Čita ga vlasničin Claude Duet po rasporedu i objavljuje u svom kanalu samo kad ima
// promena. Bez ključa je po odluci vlasnice od 2026-12-28, jer Duet ne koristi adrese sa ključem (CLAUDE.md, „Dnevni pregled za Duet”).
//
// Adresu može da otvori svako, pa su u njoj SAMO brojevi i naslovi knjiga: nikad ime, nadimak, broj karte, id ni tekst utiska ili prijave, a ni
// broj novih članova i prijava. Sastavlja je baza (public.pregled_dana, migracije 0038 i 0039), a ovde se ispisuju samo poznata polja
// (src/lib/novosti-logika.js).
//
// Zaštita baze: nema parametara (adresa sa bilo čim posle „?" se preusmerava, da se keš ne zaobiđe), odgovor stoji `TRAJE_SEKUNDI` u Vercel-ovom kešu i
// u memoriji funkcije, a istovremeni zahtevi dele isto čitanje. Greška se ne kešira.
import { ApiGreska, posaljiGresku } from "./_lib/greska.js";
import { servisniKlijent } from "./_lib/zajednicko.js";
import { jucerasnjiDan, tekstNovosti } from "../src/lib/novosti-logika.js";
import { nadjiSlicne } from "../src/lib/provera-fonda.js";

const TRAJE_SEKUNDI = 900;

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

async function sastavi(dan) {
  const klijent = servisniKlijent();
  const { data, error } = await klijent.rpc("pregled_dana", { p_dan: dan });
  if (error || !data) {
    console.error("pregled_dana nije uspeo:", error?.message ?? "prazan odgovor");
    throw new ApiGreska(500, "greska_servera", "Преглед није доступан.");
  }
  const vanFonda = await proveriFond(klijent, Array.isArray(data.van_fonda) ? data.van_fonda : []);
  return tekstNovosti({ ...data, van_fonda: vanFonda });
}

let zapamceno = null; // { dan, istice, tekst: Promise }
function pregled(dan) {
  if (zapamceno?.dan === dan && zapamceno.istice > Date.now()) return zapamceno.tekst;
  const novo = { dan, istice: Date.now() + TRAJE_SEKUNDI * 1000, tekst: sastavi(dan) };
  zapamceno = novo;
  novo.tekst.catch(() => {
    if (zapamceno === novo) zapamceno = null;
  });
  return novo.tekst;
}

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      throw new ApiGreska(405, "metod_nije_dozvoljen", "Дозвољен је само ГЕТ.");
    }
    if (req.url.includes("?")) {
      res.statusCode = 308;
      res.setHeader("Location", "/api/novosti");
      return res.end();
    }
    const telo = await pregled(jucerasnjiDan());
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", `public, max-age=0, s-maxage=${TRAJE_SEKUNDI}`);
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.end(telo);
  } catch (e) {
    posaljiGresku(res, e);
  }
}
