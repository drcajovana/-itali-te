// „Да ли је ово та књига?”: ima li u bazi knjige slične onoj koju je član upisao samo naslovom i autorom (bez ISBN-a).
// Koriste ga ručni upis (Pretraga.jsx) i dnevni pregled za Duet (api/novosti.js), pa je običan JS bez klijenta i bez mreže:
// pretragu (trazi_knjige) dobija kao funkciju. Traži se u NAŠOJ kopiji fonda, ne u COBISS-u (CLAUDE.md, „Šta se ne radi").
// Ništa se ne spaja samo: poklapanje je predlog, a odlučuje član (odnosno bibliotekar).
import { kljucTeksta } from "./uvoz-fonda.js";

export const NAJVISE_SLICNIH = 3;
const NAJVISE_PO_UPITU = 50; // granica u trazi_knjige

// Bez podnaslova („Наслов : роман", „Наслов / Autor"): u fondu ga ima, a član ga retko upisuje.
const glavni = (naslov) => String(naslov ?? "").split(/\s*:\s+|\s+[/=]\s+/)[0];
const reci = (t) => kljucTeksta(t).replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);

// Levenštajn: koliko slova treba promeniti
function razlika(a, b) {
  let red = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const novi = [i];
    for (let j = 1; j <= b.length; j++) novi[j] = Math.min(red[j] + 1, novi[j - 1] + 1, red[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    red = novi;
  }
  return red[b.length];
}
const istaRec = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && razlika(a, b) <= 1);

// 3 isti naslov; 2 sitna greška u kucanju, ili je kraći naslov (bar dve reči) ceo na početku dužeg; 0 nije slično
function slicnostNaslova(a, b) {
  if (!a.length || !b.length) return 0;
  const [x, y] = [a.join(" "), b.join(" ")];
  if (x === y) return 3;
  const duzina = Math.max(x.length, y.length);
  if (duzina >= 6 && razlika(x, y) <= Math.max(1, Math.floor(duzina * 0.12))) return 2;
  const [kraci, duzi] = a.length <= b.length ? [a, b] : [b, a];
  return kraci.length >= 2 && kraci.every((r, i) => r === duzi[i]) ? 2 : 0;
}

// "isti" kad se poklapa prezime (poslednja reč bar jednog imena, pa rade i „Андрић Иво" i „Andrić"); samo isto ime nije dovoljno.
function slicnostAutora(a, b) {
  const [x, y] = [reci(a), reci(b)];
  if (!x.length || !y.length) return "nepoznat";
  const prezimena = [a, b].flatMap((t) => String(t).split(/[,;[\]]/).map((ime) => reci(ime).at(-1)).filter(Boolean));
  return x.some((r) => r.length >= 3 && y.some((q) => istaRec(r, q)) && prezimena.some((p) => istaRec(p, r))) ? "isti" : "drugi";
}

// Ocena kandidata: 0 = ne nudi se. `sigurno`: samo isti autor (za izveštaj, gde nema ko da potvrdi).
// Isti naslov drugog autora nudi se članu samo ako naslov ima bar dve reči (strano ime ume da bude drugačije zapisano).
export function oceni(unos, knjiga, { sigurno = false } = {}) {
  const naslov = reci(glavni(unos.naslov));
  const n = Math.max(slicnostNaslova(naslov, reci(glavni(knjiga.naslov))), slicnostNaslova(reci(unos.naslov), reci(knjiga.naslov)));
  if (!n) return 0;
  const autor = slicnostAutora(unos.autor, knjiga.autor);
  if (autor === "isti") return 10 + n;
  if (sigurno || n < 3) return 0;
  if (autor === "nepoznat") return 6;
  return naslov.length >= 2 ? 3 : 0;
}

// `trazi(upit, najvise)` vraća redove iz trazi_knjige. Traži se po naslovu i po autoru (naslov sa slovnom greškom nađe se preko autora);
// kad ima previše istih naslova, i po oba zajedno. Prvo knjige iz fonda, pa po sličnosti.
export async function nadjiSlicne(trazi, unos, { samoFond = false, sigurno = false } = {}) {
  const naslov = reci(glavni(unos.naslov)).join(" ");
  const autor = reci(unos.autor).join(" ");
  const upiti = [...new Set([naslov, autor])].filter((u) => u.length >= 2);
  const odgovori = await Promise.all(upiti.map((u) => trazi(u, NAJVISE_PO_UPITU)));
  if (naslov && autor && odgovori[0]?.length >= NAJVISE_PO_UPITU) odgovori.push(await trazi(`${naslov} ${autor}`, NAJVISE_PO_UPITU));
  const poId = new Map(odgovori.flat().map((k) => [k.id, k]));
  return [...poId.values()]
    .filter((k) => !samoFond || k.u_fondu)
    .map((k) => ({ k, ocena: oceni(unos, k, { sigurno }) }))
    .filter((x) => x.ocena > 0)
    .sort((a, b) => Number(b.k.u_fondu) - Number(a.k.u_fondu) || b.ocena - a.ocena)
    .slice(0, NAJVISE_SLICNIH)
    .map((x) => x.k);
}
