import { useEffect, useRef, useState } from "react";
import TrakaNapretka from "./TrakaNapretka.jsx";
import { greskaCitanja, jeNesigurno, PISMA, urediProcitanTekst } from "../lib/ocr-logika.js";
import { pokreniCitanje } from "../lib/ocr.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.beleske.skener;

// Unutrašnjost dijaloga „Скенирај текст": član slika stranicu (ili bira sliku), tekst se čita na samom uređaju, pa ga proverava i ispravlja
// pre ubacivanja. `onTekst(tekst)` ubacuje pročitano u belešku, `onZatvori` zatvara dijalog. Slika se ne šalje ni čuva (src/lib/ocr.js).
export default function SkenerTeksta({ onTekst, onZatvori }) {
  const [pismo, setPismo] = useState("cirilica");
  const [faza, setFaza] = useState("izbor"); // izbor | radi | gotovo
  const [napredak, setNapredak] = useState({ faza: "priprema", udeo: 0 });
  const [rezultat, setRezultat] = useState("");
  const [greska, setGreska] = useState(null); // ključ iz T.greske
  const [nesigurno, setNesigurno] = useState(false); // čitač je i posle drugog pokušaja bio nesiguran
  const posao = useRef(null);

  // pri zatvaranju dijaloga u toku čitanja: radnik se gasi
  useEffect(
    () => () => {
      posao.current?.otkazi();
    },
    []
  );

  async function procitaj(e) {
    const datoteka = e.target.files?.[0];
    e.target.value = ""; // isti snimak može da se izabere ponovo
    if (!datoteka) return;
    setGreska(null);
    setFaza("radi");
    setNapredak({ faza: "priprema", udeo: 0 });
    const p = pokreniCitanje(datoteka, pismo, (f, udeo) => setNapredak({ faza: f, udeo: udeo ?? 0 }));
    posao.current = p;
    try {
      const { tekst: sirovo, pouzdanost } = await p.gotovo;
      const procitano = urediProcitanTekst(sirovo);
      if (posao.current !== p) return;
      if (!procitano) {
        setGreska("prazno");
        setFaza("izbor");
        return;
      }
      setRezultat(procitano);
      setNesigurno(jeNesigurno(pouzdanost));
      setFaza("gotovo");
    } catch (err) {
      if (err?.name === "AbortError" || posao.current !== p) return;
      console.error("čitanje teksta sa slike:", err);
      setGreska(greskaCitanja(err));
      setFaza("izbor");
    }
  }

  function prekini() {
    posao.current?.otkazi();
    posao.current = null;
    setFaza("izbor");
  }

  const izbor = (
    <>
      <p className="mt-3 text-sm text-mastilo-2">{T.uputstvo}</p>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium text-mastilo-2">{T.pismo}</legend>
        <div role="group" aria-label={T.pismo} className="mt-2 flex flex-wrap gap-2">
          {PISMA.map((p) => (
            <button key={p} type="button" aria-pressed={pismo === p} onClick={() => setPismo(p)} className={stil.cip}>
              {T.pisma[p]}
            </button>
          ))}
        </div>
      </fieldset>

      {greska && (
        <p role="alert" className="mt-4 rounded-srednji border border-bordo bg-bordo-svetla p-3 text-base font-medium text-bordo">
          {T.greske[greska]}
        </p>
      )}

      <div className="mt-4 space-y-2">
        {/* dva izbora: odmah slikanje kamerom, ili slika iz galerije (capture bez izbora ne bi dozvolio galeriju) */}
        <label className={`${stil.veliko} cursor-pointer`}>
          {T.slikaj}
          <input type="file" accept="image/*" capture="environment" onChange={procitaj} className="sr-only" />
        </label>
        <label className={`${stil.okvirno} cursor-pointer`}>
          {T.izaberi}
          <input type="file" accept="image/*" onChange={procitaj} className="sr-only" />
        </label>
        <button type="button" onClick={onZatvori} className={stil.veza + " w-full"}>
          {T.otkazi}
        </button>
      </div>
    </>
  );

  const radi = (
    <div className="mt-4 space-y-3">
      <p role="status" className="text-base font-medium">
        {napredak.faza === "drugi" ? T.drugi : napredak.faza === "citanje" ? T.cita : T.priprema}
      </p>
      <TrakaNapretka procenat={Math.round(napredak.udeo * 100)} oznaka={T.napredak} />
      {napredak.faza === "priprema" && <p className="text-sm text-mastilo-2">{T.prviPut}</p>}
      <button type="button" onClick={prekini} className={stil.okvirno}>
        {T.otkazi}
      </button>
    </div>
  );

  const gotovo = (
    <div className="mt-3 space-y-3">
      <div>
        <label htmlFor="procitan-tekst" className="text-sm font-medium text-mastilo-2">
          {T.rezultat}
        </label>
        <p className="mt-1 text-sm text-mastilo-2">{T.rezultatPomoc}</p>
        {nesigurno && (
          <p role="alert" className="mt-2 rounded-srednji border border-bordo bg-bordo-svetla p-3 text-sm font-medium text-bordo">
            {T.nesigurno}
          </p>
        )}
        <textarea id="procitan-tekst" rows={9} value={rezultat} onChange={(e) => setRezultat(e.target.value)} className={`${stil.polje} mt-2 min-h-40`} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!rezultat.trim()} onClick={() => onTekst(rezultat.trim())} className={stil.veliko}>
          {T.ubaci}
        </button>
        <button type="button" onClick={() => setFaza("izbor")} className={stil.okvirno}>
          {T.ponovo}
        </button>
        <button type="button" onClick={onZatvori} className={stil.veza}>
          {T.otkazi}
        </button>
      </div>
    </div>
  );

  return faza === "izbor" ? izbor : faza === "radi" ? radi : gotovo;
}
