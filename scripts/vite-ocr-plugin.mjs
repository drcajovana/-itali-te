// Vite dodatak: stavlja datoteke za čitanje teksta sa slike (OCR) na NAŠ sajt, u /ocr/, da se sa tuđeg servera (CDN) ništa ne preuzima.
//   /ocr/worker.min.js                     program koji čita (tesseract.js)
//   /ocr/core/tesseract-core-*.wasm.js     jezgro (tri varijante, pregledač bira onu koju njegov procesor ume)
//   /ocr/lang/srp.traineddata.gz           srpski, ćirilica
//   /ocr/lang/srp_latn.traineddata.gz      srpski, latinica
// Ove datoteke se NE ubacuju u Service Worker (vite.config.js: globIgnores „ocr/**"): preuzimaju se tek kad član prvi put
// pritisne „Скенирај текст", a ne pri instalaciji aplikacije. Izvor su paketi iz node_modules (package.json).

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const koren = path.resolve(import.meta.dirname, "..");
const nm = (...d) => path.join(koren, "node_modules", ...d);

export const OCR_DATOTEKE = [
  ["ocr/worker.min.js", nm("tesseract.js", "dist", "worker.min.js")],
  ["ocr/worker.min.js.LICENSE.txt", nm("tesseract.js", "dist", "worker.min.js.LICENSE.txt")],
  ["ocr/core/tesseract-core-lstm.wasm.js", nm("tesseract.js-core", "tesseract-core-lstm.wasm.js")],
  ["ocr/core/tesseract-core-simd-lstm.wasm.js", nm("tesseract.js-core", "tesseract-core-simd-lstm.wasm.js")],
  ["ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js", nm("tesseract.js-core", "tesseract-core-relaxedsimd-lstm.wasm.js")],
  ["ocr/core/LICENSE", nm("tesseract.js-core", "LICENSE")],
  ["ocr/lang/srp.traineddata.gz", nm("@tesseract.js-data", "srp", "4.0.0_best_int", "srp.traineddata.gz")],
  ["ocr/lang/srp_latn.traineddata.gz", nm("@tesseract.js-data", "srp_latn", "4.0.0_best_int", "srp_latn.traineddata.gz")],
];

const tip = (ime) => (ime.endsWith(".js") ? "text/javascript" : ime.endsWith(".txt") || ime.endsWith("LICENSE") ? "text/plain" : "application/octet-stream");

export function ocrDatoteke() {
  return {
    name: "ocr-datoteke",
    // razvojni server: isti putevi kao u izgrađenoj aplikaciji
    configureServer(server) {
      server.middlewares.use((req, res, sledeci) => {
        const putanja = decodeURIComponent((req.url ?? "").split("?")[0]).replace(/^\//, "");
        const stavka = OCR_DATOTEKE.find(([ime]) => ime === putanja);
        if (!stavka || !existsSync(stavka[1])) return sledeci();
        res.setHeader("Content-Type", tip(putanja));
        res.end(readFileSync(stavka[1]));
      });
    },
    generateBundle() {
      for (const [fileName, izvor] of OCR_DATOTEKE) {
        if (!existsSync(izvor)) throw new Error(`Nedostaje datoteka za OCR: ${izvor} (npm install)`);
        this.emitFile({ type: "asset", fileName, source: readFileSync(izvor) });
      }
    },
  };
}
