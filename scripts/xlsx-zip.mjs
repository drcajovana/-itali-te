// Čitanje zip-a (xlsx) bez biblioteke: središnji direktorijum na kraju fajla, pa lokalno zaglavlje svakog fajla (deflate ili stored).
// Vraća Map(ime u arhivi → funkcija koja daje tekst fajla). Koriste ga cobiss-xlsx-u-csv.mjs i uvezi-policu.mjs.
import { inflateRawSync } from "node:zlib";

export function raspakujZip(zip) {
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 70000); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("fajl nije xlsx (zip bez središnjeg direktorijuma)");
  const broj = zip.readUInt16LE(eocd + 10);
  let p = zip.readUInt32LE(eocd + 16);
  const fajlovi = new Map();
  for (let n = 0; n < broj; n++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error("oštećen zip");
    const metod = zip.readUInt16LE(p + 10);
    const velicina = zip.readUInt32LE(p + 20);
    const lokalno = zip.readUInt32LE(p + 42);
    const imeDuzina = zip.readUInt16LE(p + 28);
    const extra = zip.readUInt16LE(p + 30);
    const komentar = zip.readUInt16LE(p + 32);
    const ime = zip.toString("utf8", p + 46, p + 46 + imeDuzina);
    const pocetak = lokalno + 30 + zip.readUInt16LE(lokalno + 26) + zip.readUInt16LE(lokalno + 28);
    const sirovo = zip.subarray(pocetak, pocetak + velicina);
    fajlovi.set(ime, () => (metod === 8 ? inflateRawSync(sirovo) : metod === 0 ? sirovo : (() => { throw new Error(`nepoznata kompresija ${metod}`); })()).toString("utf8"));
    p += 46 + imeDuzina + extra + komentar;
  }
  return fajlovi;
}
