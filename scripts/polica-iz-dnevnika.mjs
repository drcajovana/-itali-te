// Čista logika uvoza police iz COBISS dnevnika pozajmica (xlsx jednog člana). Bez mreže i fajlova (proverava je test:api).
// Dnevnik ima po red za svaku radnju (pozajmica, produženje, rezervacija, vraćanje), naslov skraćen sa „..." i COBISS.SR-ID, a nema ISBN.
import { kljucTeksta, normTekst } from "../src/lib/uvoz-fonda.js";

export const KOLONE_DNEVNIKA = {
  trenutak: "Датум трансакције",
  radnja: "Ознака трансакције",
  kartica: "Број чланске карте",
  cobissId: "COBISS.SR-ID",
  naslov: "Наслов",
  autor: "Аутор",
  pozajmljeno: "Датум позајмице/резервације",
  rok: "Датум очекиваног враћања/истека важења",
};

const KUCI = "позајмица ван библиотеке";
const PRODUZENJE = "продужење"; // „продужење рока позајмице" i „продужење преко COBISS Plus": knjiga je kod člana, i kad je sama pozajmica pre početka dnevnika
const CITAONICA = "позајмица за читаоницу";
const VRACANJE = "враћање"; // „враћање/брисање грађе из евиденције код члана"; isto ime nosi i brisanje rezervacije, zato mora biti POSLE pozajmice

// „31.03.2022 19:38:44" → „2022-03-31 19:38:44" (poredi se kao tekst); bez ispravnog datuma "".
export function isoTrenutak(s) {
  const m = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\.?(?:\s+(\d{2}:\d{2}:\d{2}))?/.exec(String(s ?? ""));
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}${m[4] ? ` ${m[4]}` : ""}` : "";
}
const dan = (s) => isoTrenutak(s).slice(0, 10) || null;
const cisto = (v) => String(v ?? "").normalize("NFC").replace(/\s+/g, " ").trim();

// Redovi iz xlsx-a (prvi je zaglavlje) → { kartica, knjige } ili { greska }. Dnevnik mora biti JEDNOG člana.
// knjiga: { cobissId, naslov, autor, kako: "kuci" | "citaonica" | "rezervacija", pocetak, kraj, jos } (poslednja pozajmica).
export function knjigeIzDnevnika(redovi, danas) {
  const zaglavlje = (redovi?.[0] ?? []).map(cisto);
  const i = {};
  for (const [k, ime] of Object.entries(KOLONE_DNEVNIKA)) {
    i[k] = zaglavlje.indexOf(ime);
    if (i[k] < 0) return { greska: `u zaglavlju nema kolone „${ime}"` };
  }
  const stavke = redovi.slice(1).map((r) => Object.fromEntries(Object.keys(KOLONE_DNEVNIKA).map((k) => [k, cisto(r[i[k]])]))).filter((s) => s.cobissId);
  const kartice = [...new Set(stavke.map((s) => s.kartica).filter(Boolean))];
  if (kartice.length !== 1) return { greska: `dnevnik mora biti jednog člana, a ima ${kartice.length} brojeva članske karte` };

  const poKnjizi = new Map();
  for (const s of stavke) {
    const id = s.cobissId.replace(/\.0$/, "");
    if (!poKnjizi.has(id)) poKnjizi.set(id, []);
    poKnjizi.get(id).push(s);
  }
  const knjige = [...poKnjizi].map(([cobissId, sve]) => {
    const kuci = sve.filter((s) => s.radnja === KUCI || s.radnja.startsWith(PRODUZENJE));
    const citaonica = sve.filter((s) => s.radnja === CITAONICA);
    const kako = kuci.length ? "kuci" : citaonica.length ? "citaonica" : "rezervacija";
    const pozajmice = kuci.length ? kuci : citaonica;
    // poslednja pozajmica (po trenutku radnje): od nje su datum uzimanja i vraćanje
    const poslednja = [...pozajmice].sort((a, b) => isoTrenutak(a.trenutak).localeCompare(isoTrenutak(b.trenutak))).at(-1);
    let pocetak = null;
    let kraj = null;
    let jos = false;
    if (poslednja) {
      pocetak = dan(poslednja.pozajmljeno) ?? dan(poslednja.trenutak);
      const vracanja = sve.filter((s) => s.radnja.startsWith(VRACANJE) && isoTrenutak(s.trenutak) >= isoTrenutak(poslednja.trenutak)).map((s) => isoTrenutak(s.trenutak)).sort();
      kraj = vracanja[0]?.slice(0, 10) ?? null;
      if (kraj && pocetak && kraj < pocetak) kraj = null; // baza ne prima kraj pre početka
      jos = !kraj && kako === "kuci" && (dan(poslednja.rok) ?? "") >= danas;
    }
    return { cobissId, naslov: sve[0].naslov, autor: sve.find((s) => s.autor)?.autor ?? "", kako, pocetak, kraj, jos };
  });
  return { kartica: kartice[0], knjige };
}

// Spisak za izbor (CSV, i kad ga Excel ponovo sačuva): čitaju se SAMO prva kolona („da" = čitala) i kolona „COBISS ID",
// pa ne smeta ni ako Excel pokvari ćirilicu u naslovima. Razdvajač je ; ili , (po zaglavlju).
export function izborIzCsv(tekst) {
  const t = String(tekst ?? "").replace(/^\uFEFF/, "").replace(/^sep=.\r?\n/, "");
  const zaglavlje = t.split(/\r?\n/, 1)[0];
  const d = /(.)"?COBISS ID/.exec(zaglavlje.replace(/"COBISS ID"/, "COBISS ID"))?.[1];
  if (d !== ";" && d !== "," && d !== "\t") return { greska: "u zaglavlju spiska nema kolone „COBISS ID\"" };
  const redovi = [];
  let red = [];
  let polje = "";
  let uNavodnicima = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (uNavodnicima) {
      if (c === '"' && t[i + 1] === '"') (polje += '"'), i++;
      else if (c === '"') uNavodnicima = false;
      else polje += c;
    } else if (c === '"' && polje === "") uNavodnicima = true;
    else if (c === d) (red.push(polje), (polje = ""));
    else if (c === "\n") (red.push(polje), redovi.push(red), (red = []), (polje = ""));
    else if (c !== "\r") polje += c;
  }
  if (polje || red.length) (red.push(polje), redovi.push(red));
  const kolonaId = redovi[0].findIndex((x) => x.trim() === "COBISS ID");
  const da = new Set();
  const nejasno = [];
  for (const r of redovi.slice(1)) {
    const id = String(r[kolonaId] ?? "").trim();
    if (!id) continue;
    const odgovor = String(r[0] ?? "").trim().toLowerCase();
    if (odgovor === "da" || odgovor === "да") da.add(id);
    else if (odgovor !== "ne" && odgovor !== "не") nejasno.push(id);
  }
  return { da, nejasno };
}

// Bez izbora: samo knjige nošene kući. Sa izborom: tačno one sa „da" (i iz čitaonice ili samo rezervisane, ako ih tako označi).
export const izaberi = (knjige, da = null) => knjige.filter((k) => (da ? da.has(k.cobissId) : k.kako === "kuci"));

const reci = (t) => normTekst(String(t ?? "").normalize("NFC")).replace(/[^a-z0-9]+/g, " ").trim();
const kljucKnjige = (k) => `${kljucTeksta(k.naslov)}|${kljucTeksta(k.autor)}|${k.godina ?? ""}`;

export function indeksirajKnjige(knjige) {
  return {
    sve: knjige.map((k) => ({ ...k, rNaslov: reci(k.naslov), rAutor: ` ${reci(k.autor)} ` })),
    poIsbn: new Map(knjige.filter((k) => k.isbn).map((k) => [k.isbn, k])),
    poKljucu: new Map(knjige.map((k) => [kljucKnjige(k), k])),
  };
}

// Knjiga iz dnevnika → knjiga u bazi. 1) preko COBISS ID: zapis iz lokalnih CSV-a uvoza (ISBN, pa naslov+autor+godina);
// 2) po naslovu (skraćen „..." znači „počinje sa") i prezimenu autora, samo ako je kandidat JEDAN. Bez autora naslov mora biti ceo i isti.
export function nadjiKnjigu(stavka, izCsv, indeks) {
  if (izCsv) {
    const k = (izCsv.isbn && indeks.poIsbn.get(izCsv.isbn)) || indeks.poKljucu.get(kljucKnjige(izCsv));
    if (k) return { knjiga: k, kako: "COBISS ID" };
  }
  const skracen = /(\.\.\.|…)\s*$/.test(stavka.naslov);
  const naslov = reci(stavka.naslov);
  const prezime = reci(String(stavka.autor).split(/[,=]/)[0]);
  if (!naslov || (skracen && !prezime)) return { knjiga: null, razlog: "nema dovoljno podataka za poklapanje po naslovu" };
  const kandidati = indeks.sve.filter((x) => {
    const pocetak = skracen ? x.rNaslov.startsWith(naslov) : x.rNaslov === naslov || (Boolean(prezime) && x.rNaslov.startsWith(`${naslov} `));
    return pocetak && (!prezime || x.rAutor.includes(` ${prezime} `));
  });
  if (kandidati.length === 1) return { knjiga: kandidati[0], kako: "naslov i autor" };
  return { knjiga: null, razlog: kandidati.length ? `više mogućih knjiga (${kandidati.length})` : "nema je u bazi" };
}

// Plan upisa: jedan red police po knjizi (dva COBISS zapisa iste knjige se spajaju, ostaje kasnija pozajmica); ono što je već na polici se ne dira.
export function planPolice(nadjene, vecNaPolici) {
  const poKnjizi = new Map();
  for (const x of nadjene) {
    const stari = poKnjizi.get(x.knjiga.id);
    if (!stari || String(x.stavka.pocetak ?? "") > String(stari.stavka.pocetak ?? "")) poKnjizi.set(x.knjiga.id, x);
  }
  const sve = [...poKnjizi.values()];
  return { nove: sve.filter((x) => !vecNaPolici.has(x.knjiga.id)), vecTu: sve.filter((x) => vecNaPolici.has(x.knjiga.id)) };
}

// Red za upis. Datum čitanja se NE upisuje (odluka vlasnice 2026-11-30): ni početak ni kraj, a ni datum pozajmice u `izmenjeno`.
// `izmenjeno` je ista stara oznaka za sve uvezene: polica se reda po njemu, pa one stoje ispod knjiga koje je član sam označio.
export const OZNAKA_UVOZA = "2000-01-01T12:00:00Z";
export function redPolice(clanId, { knjiga }) {
  return { clan_id: clanId, knjiga_id: knjiga.id, status: "procitano", datum_pocetka: null, datum_kraja: null, napredak: 100, izmenjeno: OZNAKA_UVOZA };
}
