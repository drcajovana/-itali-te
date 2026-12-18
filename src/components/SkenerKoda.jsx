import { useEffect, useRef, useState } from "react";
import { greskaKamere, isbnIzKoda, napraviPotvrdu } from "../lib/skener-logika.js";
import { napraviDetektor, otvoriKameru } from "../lib/skener.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.pretraga.skener;
const RAZMAK_CITANJA = 250; // ms između dva pokušaja čitanja

// Unutrašnjost dijaloga za skeniranje: uživo slika sa kamere i okvir; kad se isti bar-kod knjige pročita nekoliko puta zaredom
// (skener-logika.js, napraviPotvrdu), javlja ISBN-13 preko `onIsbn`. Jedno čitanje nije dovoljno: ume da bude pogrešno.
// Kamera se gasi pri zatvaranju (i pri odlasku sa ekrana). `onZatvori` je dugme „Откажи”.
export default function SkenerKoda({ onIsbn, onZatvori }) {
  const video = useRef(null);
  const naIsbn = useRef(onIsbn);
  const [faza, setFaza] = useState("pokrece"); // pokrece | trazi
  const [greska, setGreska] = useState(null); // ključ iz T.greske
  const [pogresanKod, setPogresanKod] = useState(false);
  const [napredak, setNapredak] = useState({ broj: 0, potrebno: 1, vise: false }); // koliko istih čitanja zaredom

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

        const potvrda = napraviPotvrdu();
        const procitaj = async () => {
          if (kraj) return;
          try {
            const isbnovi = [];
            let pogresan = false;
            for (const kod of await detektor.detect(el)) {
              const isbn = isbnIzKoda(kod.rawValue);
              if (isbn) isbnovi.push(isbn);
              else pogresan = true;
            }
            const stanje = potvrda.primi(isbnovi);
            if (stanje.potvrdjen) {
              kraj = true;
              naIsbn.current(stanje.potvrdjen);
              return;
            }
            setNapredak({ broj: stanje.broj, potrebno: stanje.potrebno, vise: stanje.vise });
            setPogresanKod(pogresan && isbnovi.length === 0);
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
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-linija">
            <div className="h-full rounded-full bg-bordo transition-[width] duration-200" style={{ width: `${Math.round((napredak.broj / napredak.potrebno) * 100)}%` }} />
          </div>
          <p role="status" className="min-h-6 text-base font-medium">
            {napredak.vise ? T.viseKodova : napredak.broj > 0 ? T.citam : pogresanKod ? T.nijeKnjiga : faza === "trazi" ? T.trazim : T.pokrece}
          </p>
        </>
      )}
      <button type="button" onClick={onZatvori} className={stil.okvirno}>
        {T.otkazi}
      </button>
    </div>
  );
}
