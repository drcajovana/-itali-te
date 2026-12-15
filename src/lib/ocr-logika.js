// Čista logika čitanja teksta sa slike (bez kamere, bez biblioteke), da je test:api proverava bez mreže.
// Čitanje je u ocr.js, ekran u components/SkenerTeksta.jsx.

// Pismo knjige → jezik za Tesseract (podaci su na našem sajtu, /ocr/lang/).
export const PISMA = ["cirilica", "latinica"];
export const JEZIK_PISMA = { cirilica: "srp", latinica: "srp_latn" };

// Najveća stranica slike koja se šalje na čitanje (u pikselima): veća slika samo usporava, a ne čita bolje.
export const NAJVECA_STRANA_SLIKE = 1800;

// Nove mere slike tako da duža strana ne pređe `najvise`; manja slika ostaje kakva jeste.
export function novaVelicina(sirina, visina, najvise = NAJVECA_STRANA_SLIKE) {
  const duza = Math.max(sirina, visina);
  if (!(duza > najvise)) return { sirina, visina };
  const razmera = najvise / duza;
  return { sirina: Math.max(1, Math.round(sirina * razmera)), visina: Math.max(1, Math.round(visina * razmera)) };
}

// Sirov izlaz čitača → tekst za belešku. Svaki red slike je u izlazu poseban red, a to je u belešci ružno:
//   - obični prelom reda postaje razmak;
//   - prazan red ostaje kraj pasusa samo ako prethodni pasus završava znakom kraja rečenice (. ! ? … : ” »); inače je to
//     razmak između redova koji je čitač pogrešno shvatio kao pasus, pa se redovi spajaju;
//   - reč prelomljena crticom na kraju reda („чита-\nоци") se spaja, ako sledeći red počinje malim slovom;
//   - višestruki razmaci se skupljaju, razmaci sa krajeva se skidaju.
const KRAJ_RECENICE = /[.!?…:»”"”)]$/u;

export function urediProcitanTekst(sirovo) {
  const redovi = String(sirovo ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u00ad/g, "") // meka crtica
    .split("\n")
    .map((r) => r.replace(/[^\S\n]+/g, " ").trim());
  const pasusi = [];
  let tekuci = "";
  let prazanRed = false;
  for (const red of redovi) {
    if (red === "") {
      prazanRed = true;
      continue;
    }
    if (!tekuci) {
      tekuci = red;
    } else if (prazanRed && KRAJ_RECENICE.test(tekuci)) {
      pasusi.push(tekuci);
      tekuci = red;
    } else if (/\p{L}-$/u.test(tekuci) && /^\p{Ll}/u.test(red)) {
      tekuci = tekuci.slice(0, -1) + red;
    } else {
      tekuci = `${tekuci} ${red}`;
    }
    prazanRed = false;
  }
  if (tekuci) pasusi.push(tekuci);
  return pasusi.join("\n\n");
}

// Ubacivanje pročitanog teksta u polje: iza onoga što već piše, odvojeno praznim redom; najviše `najvise` znakova.
// Vraća { tekst, skraceno }.
export function ubaciProcitano(postojeci, novi, najvise) {
  const staro = String(postojeci ?? "").trimEnd();
  const dodatak = String(novi ?? "").trim();
  const ukupno = staro ? (dodatak ? `${staro}\n\n${dodatak}` : staro) : dodatak;
  return ukupno.length > najvise ? { tekst: ukupno.slice(0, najvise).trimEnd(), skraceno: true } : { tekst: ukupno, skraceno: false };
}

// Pouzdanost čitanja (0..100, prosek koji daje sam čitač). Probom na fotografijama sa senkom, nagibom i zamućenjem:
// iznad 85 tekst je skoro uvek tačan, ispod 75 ima mnogo grešaka, ispod 60 je uglavnom smeće.
export const DRUGI_POKUSAJ_ISPOD = 85; // slabije od ovoga: slika se obrađuje još jednom, jače, pa se uzima bolje čitanje
export const UPOZORI_ISPOD = 75; // i posle drugog pokušaja slabije od ovoga: član se upozorava da tekst ima mnogo grešaka
export const NAJVECA_STRANA_POJACANE = 2200;

// Bolje od dva čitanja ({ tekst, pouzdanost }): ono sa većom pouzdanošću; ako drugo ne postoji ili nema teksta, prvo.
export function izaberiBolje(prvo, drugo) {
  if (!drugo || !String(drugo.tekst ?? "").trim()) return prvo;
  if (!prvo || !String(prvo.tekst ?? "").trim()) return drugo;
  return drugo.pouzdanost > prvo.pouzdanost ? drugo : prvo;
}

// Redovi u kojima je i sam čitač nesiguran (ispod ovoga) su skoro uvek smeće sa ivica slike: sto, senka, hrbat knjige.
export const NAJSLABIJI_RED = 50;

// Rezultat čitača (data iz Tesseract-a: { text, confidence, blocks }) → { tekst, pouzdanost }: izbacuje redove sa slabom
// pouzdanošću i računa pouzdanost samo za ono što je ostalo (prosek po redovima, red teži koliko ima znakova).
// Pasusi ostaju odvojeni praznim redom. Ako čitač nije vratio redove, uzima se ceo tekst i njegova ukupna pouzdanost.
export function ocistiCitanje(data) {
  const pasusi = [];
  for (const blok of data?.blocks ?? []) for (const pasus of blok.paragraphs ?? []) pasusi.push(pasus.lines ?? []);
  if (!pasusi.length) return { tekst: String(data?.text ?? ""), pouzdanost: Number(data?.confidence ?? 0) };
  const tekstovi = [];
  let tezina = 0;
  let zbir = 0;
  let dobreReci = 0;
  let izostavljeneReci = 0;
  for (const redovi of pasusi) {
    const dobri = [];
    for (const red of redovi) {
      // reči: šum se izbacuje; reč koju je čitač pročitao vrlo nesigurno menja se znakom „…", da član vidi gde nešto fali
      const delovi = [];
      let znakova = 0;
      let ponderisano = 0;
      let dobre = 0;
      let slabe = 0;
      if (red.words) {
        for (const rec of red.words) {
          const t = String(rec.text ?? "").trim();
          const vrsta = t ? vrstaReci(rec) : "sum";
          if (vrsta === "sum") continue;
          if (vrsta === "slaba") {
            slabe++;
            if (delovi[delovi.length - 1] !== "…") delovi.push("…");
            continue;
          }
          dobre++;
          delovi.push(t);
          znakova += t.length;
          ponderisano += t.length * rec.confidence;
        }
      } else {
        const t = String(red.text ?? "").trim();
        if (t) {
          delovi.push(t);
          znakova = t.length;
          ponderisano = t.length * red.confidence;
          dobre = t.split(/\s+/).length;
        }
      }
      const pouzdanostReda = znakova ? ponderisano / znakova : 0;
      if (!znakova || pouzdanostReda < NAJSLABIJI_RED) {
        izostavljeneReci += dobre + slabe; // ceo red je odbačen
        continue;
      }
      dobreReci += dobre;
      izostavljeneReci += slabe;
      tezina += znakova;
      zbir += ponderisano;
      dobri.push(delovi.join(" "));
    }
    if (dobri.length) tekstovi.push(dobri.join("\n"));
  }
  const ukupno = dobreReci + izostavljeneReci;
  // pouzdanost: prosek sigurnosti sačuvanih reči, umanjen za udeo izostavljenih (mnogo „…" znači da je slika loša)
  return { tekst: tekstovi.join("\n\n"), pouzdanost: tezina && ukupno ? (zbir / tezina) * (dobreReci / ukupno) : 0 };
}

// Vrsta reči iz čitača: "sum" (nema nijedno slovo ni broj, a nije pravi znak interpunkcije: | _ ~ ...), "slaba" (slova, ali je čitač
// vrlo nesiguran ili je usamljeno nesigurno slovo; i, u, o, a su prave reči, ali ih čitač čita sigurno), inače "dobra".
const imaSlovoIliBroj = /[\p{L}\p{N}]/u;
const SUM_ZNACI = /^[|_~\\/[\]{}=<>·^]+$/u;
function vrstaReci(rec) {
  const t = String(rec.text).trim();
  if (!imaSlovoIliBroj.test(t)) return SUM_ZNACI.test(t) || rec.confidence < 60 ? "sum" : "dobra";
  if (rec.confidence < 30 || (t.length === 1 && rec.confidence < 60)) return "slaba";
  return "dobra";
}

export const jeNesigurno = (pouzdanost) => !(pouzdanost >= UPOZORI_ISPOD);

// Jače čitljiva slika za loše fotografije (senka preko stranice, zamućenje, šum): nijanse sive → blago zamućenje
// (skida zrnca) → crno-belo po lokalnom proseku (prag prati svetlo, pa senka ne guta tekst). Radi nad nizom piksela:
// `sivi` je Uint8Array širine `sirina` i visine `visina` (0 crno, 255 belo); vraća novi niz iste mere sa vrednostima 0 ili 255.
export function pojacajSive(sivi, sirina, visina, { zamucenje = 2, prozor = 0.08, osetljivost = 0.2 } = {}) {
  const integralna = (niz) => {
    const sir = sirina + 1;
    const I = new Float64Array(sir * (visina + 1));
    for (let y = 0; y < visina; y++) {
      let red = 0;
      for (let x = 0; x < sirina; x++) {
        red += niz[y * sirina + x];
        I[(y + 1) * sir + x + 1] = I[y * sir + x + 1] + red;
      }
    }
    return I;
  };
  // prosek u kvadratu poluprečnika r oko svakog piksela (kvadrat se na ivicama seče)
  const prosek = (I, x, y, r) => {
    const sir = sirina + 1;
    const x1 = Math.max(0, x - r);
    const x2 = Math.min(sirina - 1, x + r);
    const y1 = Math.max(0, y - r);
    const y2 = Math.min(visina - 1, y + r);
    const zbir = I[(y2 + 1) * sir + x2 + 1] - I[y1 * sir + x2 + 1] - I[(y2 + 1) * sir + x1] + I[y1 * sir + x1];
    return zbir / ((x2 - x1 + 1) * (y2 - y1 + 1));
  };
  const I1 = integralna(sivi);
  const mutno = new Float32Array(sirina * visina);
  for (let y = 0; y < visina; y++) for (let x = 0; x < sirina; x++) mutno[y * sirina + x] = prosek(I1, x, y, zamucenje);
  const I2 = integralna(mutno);
  const r = Math.max(7, Math.round((Math.min(sirina, visina) * prozor) / 2));
  const izlaz = new Uint8Array(sirina * visina);
  for (let y = 0; y < visina; y++) {
    for (let x = 0; x < sirina; x++) {
      const p = y * sirina + x;
      izlaz[p] = mutno[p] <= prosek(I2, x, y, r) * (1 - osetljivost) ? 0 : 255;
    }
  }
  return izlaz;
}

// Greška pri pripremi slike ili čitanju → ključ u tekst.beleske.skener.greske.
//   slika    slika se ne može otvoriti (neispravna ili nepodržana datoteka)
//   opsta    ostalo (nema WebAssembly-ja, nema memorije, datoteke za čitanje se nisu preuzele...)
export function greskaCitanja(e) {
  const ime = e?.name ?? "";
  if (e?.kod === "slika" || ime === "InvalidStateError" || ime === "EncodingError") return "slika";
  return "opsta";
}
