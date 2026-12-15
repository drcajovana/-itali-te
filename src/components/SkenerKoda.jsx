import { useEffect, useRef, useState } from "react";
import { greskaKamere, isbnIzKoda } from "../lib/skener-logika.js";
import { napraviDetektor, otvoriKameru } from "../lib/skener.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.pretraga.skener;
const RAZMAK_CITANJA = 250; // ms između dva pokušaja čitanja

// Unutrašnjost dijaloga za skeniranje: uživo slika sa kamere i okvir; čim se pročita bar-kod knjige, javlja ISBN-13 preko `onIsbn`.
// Kamera se gasi pri zatvaranju (i pri odlasku sa ekrana). `onZatvori` je dugme „Откажи”.
export default function SkenerKoda({ onIsbn, onZatvori }) {
  const video = useRef(null);
  const naIsbn = useRef(onIsbn);
  const [faza, setFaza] = useState("pokrece"); // pokrece | trazi
  const [greska, setGreska] = useState(null); // ključ iz T.greske
  const [pogresanKod, setPogresanKod] = useState(false);

  useEffect(() => {
    naIsbn.current = onIsbn;
  });

  useEffect(() => {
    let kraj = false;
    let tok = null;
    let sat = null;

    async function pokreni() {
      try {
        tok = await otvoriKameru();
        if (kraj) return;
        const el = video.current;
        el.srcObject = tok;
        await el.play();
        const detektor = napraviDetektor();
        if (kraj) return;
        setFaza("trazi");

        const procitaj = async () => {
          if (kraj) return;
          try {
            let pogresan = false;
            for (const kod of await detektor.detect(el)) {
              const isbn = isbnIzKoda(kod.rawValue);
              if (isbn) {
                kraj = true;
                naIsbn.current(isbn);
                return;
              }
              pogresan = true;
            }
            if (!kraj) setPogresanKod(pogresan);
          } catch {
            // slika još nije spremna; sledeći pokušaj
          }
          if (!kraj) sat = setTimeout(procitaj, RAZMAK_CITANJA);
        };
        procitaj();
      } catch (e) {
        console.error("skener:", e?.name ?? e?.message);
        if (!kraj) setGreska(greskaKamere(e));
      }
    }
    pokreni();

    return () => {
      kraj = true;
      clearTimeout(sat);
      tok?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="mt-3 space-y-3">
      <p className="text-sm text-mastilo-2">{T.uputstvo}</p>
      {greska ? (
        <p role="alert" className="rounded-srednji border border-bordo bg-bordo-svetla p-3 text-base font-medium text-bordo">
          {T.greske[greska]}
        </p>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-srednji bg-mastilo">
            <video ref={video} muted playsInline aria-label={T.slika} className="aspect-[4/3] w-full object-cover" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-[10%] inset-y-[28%] rounded-mali border-2 border-povrsina/85" />
          </div>
          <p role="status" className="min-h-6 text-base font-medium">
            {pogresanKod ? T.nijeKnjiga : faza === "trazi" ? T.trazim : T.pokrece}
          </p>
        </>
      )}
      <button type="button" onClick={onZatvori} className={stil.okvirno}>
        {T.otkazi}
      </button>
    </div>
  );
}
