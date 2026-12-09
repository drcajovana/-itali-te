import { useEffect, useRef, useState } from "react";
import { brojStrane, prikazaniNapredak, procenatStrana, unosStrane } from "../lib/polica-logika.js";
import { postaviNapredak } from "../lib/polica.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import TrakaNapretka from "./TrakaNapretka.jsx";

const T = tekst.knjigaEkran.polica;

const stranaOd = (n, ukupno) => T.stranaOd.replace("{n}", String(n)).replace("{ukupno}", String(ukupno));
const samoCifre = (v) => v.replace(/\D/g, "").slice(0, 5);
const TRAJANJE_PORUKE = 2500;

// Dugme sa znakom „−" ili „+" uz klizač: 44 px, jedna strana po dodiru.
const stepper = "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-linija bg-povrsina text-xl font-semibold text-bordo transition active:scale-[.97] disabled:opacity-40";

// Napredak čitanja jednim potezom: klizač i dugmad „−" / „+". Strana se čuva čim se klizač pusti (ili dodirne dugme), bez dugmeta
// „Сачувај". Dok broj strana knjige nije upisan, umesto klizača stoji jedno polje „Колико страна има књига?", jednom.
// `red` je red police (id, strana, ukupno_strana, napredak); `onRed(novi)` javlja sačuvani red. `izmenaUkupno` nudi vezu za ispravku
// broja strana (na stranici knjige).
export default function KlizacStrane({ red, onRed, izmenaUkupno = false }) {
  const ukupno = red.ukupno_strana ?? null;
  const [strana, setStrana] = useState(brojStrane(red.strana) ?? 0);
  const [polje, setPolje] = useState(ukupno ? String(ukupno) : "");
  const [menjaUkupno, setMenjaUkupno] = useState(false);
  const [poruka, setPoruka] = useState(null); // { tekst, greska }
  const [zauzet, setZauzet] = useState(false);
  const klizac = useRef(null);
  const lanac = useRef(Promise.resolve()); // upisi idu jedan za drugim, da stariji ne pregazi noviji
  const poslednja = useRef(strana); // strana koju je član poslednju tražio
  const sacuvana = useRef(brojStrane(red.strana) ?? 0); // poslednja strana koja je zaista sačuvana
  const sat = useRef(null);
  const ukupnoRef = useRef(ukupno);
  const redRef = useRef(red);
  const onRedRef = useRef(onRed);

  useEffect(() => {
    redRef.current = red;
    onRedRef.current = onRed;
    ukupnoRef.current = ukupno;
  });

  // red se promenio spolja (drugo stanje, ponovno učitavanje): uskladi klizač. Sopstveni upis ovde ne vraća klizač unazad,
  // jer je sacuvana.current već postavljena na tu stranu.
  useEffect(() => {
    const s = brojStrane(red.strana) ?? 0;
    if (s === sacuvana.current) return;
    setStrana(s);
    poslednja.current = s;
    sacuvana.current = s;
  }, [red.strana]);

  useEffect(() => () => clearTimeout(sat.current), []);

  const pokaziPoruku = (p) => {
    clearTimeout(sat.current);
    setPoruka(p);
    if (!p.greska) sat.current = setTimeout(() => setPoruka(null), TRAJANJE_PORUKE);
  };

  function upisi(nova) {
    poslednja.current = nova;
    lanac.current = lanac.current.then(async () => {
      if (nova === sacuvana.current && redRef.current.strana === nova) return;
      const unos = unosStrane(nova, ukupnoRef.current);
      if (!unos.ok) {
        pokaziPoruku({ tekst: T.straneGreske[unos.razlog], greska: true });
        return;
      }
      setZauzet(true);
      try {
        const novi = await postaviNapredak(redRef.current.id, unos.polja);
        sacuvana.current = novi.strana ?? nova;
        onRedRef.current?.(novi);
        if (poslednja.current === nova) pokaziPoruku({ tekst: T.sacuvano });
      } catch (e) {
        console.error("napredak:", e);
        setStrana(sacuvana.current);
        poslednja.current = sacuvana.current;
        pokaziPoruku({ tekst: T.napredakGreska, greska: true });
      }
      setZauzet(false);
    });
    return lanac.current;
  }

  // „change" stiže tek kad se klizač pusti (i posle svake strelice na tastaturi), pa se upis ne šalje u toku vučenja
  useEffect(() => {
    const el = klizac.current;
    if (!el) return undefined;
    const naPustanje = () => upisi(Number(el.value));
    el.addEventListener("change", naPustanje);
    return () => el.removeEventListener("change", naPustanje);
  });

  const pomeri = (razlika) => {
    const nova = Math.min(ukupno, Math.max(0, strana + razlika));
    setStrana(nova);
    return upisi(nova);
  };

  async function sacuvajUkupno(e) {
    e.preventDefault();
    const unos = unosStrane(strana, polje);
    if (!unos.ok) return setPoruka({ tekst: T.straneGreske[unos.razlog], greska: true });
    setZauzet(true);
    setPoruka(null);
    try {
      const novi = await postaviNapredak(red.id, unos.polja);
      sacuvana.current = novi.strana ?? strana;
      onRed?.(novi);
      setMenjaUkupno(false);
      pokaziPoruku({ tekst: T.sacuvano });
    } catch (err) {
      console.error("ukupno strana:", err);
      setPoruka({ tekst: T.napredakGreska, greska: true });
    }
    setZauzet(false);
  }

  const unosUkupnog = !ukupno || menjaUkupno;
  const procenat = ukupno ? (procenatStrana(strana, ukupno) ?? 0) : prikazaniNapredak(red);

  return (
    <div className="space-y-2">
      <h3 className="sr-only">{T.napredak}</h3>

      {ukupno ? (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm tabular-nums text-mastilo-2">{stranaOd(strana, ukupno)}</p>
            <span className="font-naslov text-[17px] font-bold tabular-nums tracking-[-0.03em] text-bordo">{T.procenat.replace("{n}", String(procenat))}</span>
          </div>
          <TrakaNapretka procenat={procenat} oznaka={T.napredak} />
          <div className="flex items-center gap-1">
            <button type="button" aria-label={T.manje} disabled={strana <= 0} onClick={() => pomeri(-1)} className={stepper}>
              <span aria-hidden="true">−</span>
            </button>
            <input
              ref={klizac}
              type="range"
              aria-label={T.klizacOznaka}
              aria-valuetext={stranaOd(strana, ukupno)}
              min={0}
              max={ukupno}
              step={1}
              value={Math.min(strana, ukupno)}
              onChange={(e) => setStrana(Number(e.target.value))}
              className="block h-11 min-w-0 flex-1 accent-bordo"
            />
            <button type="button" aria-label={T.vise} disabled={strana >= ukupno} onClick={() => pomeri(1)} className={stepper}>
              <span aria-hidden="true">+</span>
            </button>
          </div>
        </>
      ) : (
        procenat > 0 && (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <p aria-hidden="true" className="text-sm font-semibold">
                {T.napredak}
              </p>
              <span className="font-naslov text-[17px] font-bold tabular-nums tracking-[-0.03em] text-bordo">{T.procenat.replace("{n}", String(procenat))}</span>
            </div>
            <TrakaNapretka procenat={procenat} oznaka={T.napredak} />
          </>
        )
      )}

      {unosUkupnog && (
        <form onSubmit={sacuvajUkupno} className="flex items-end gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
            {T.ukupnoPitanje}
            <input inputMode="numeric" autoComplete="off" value={polje} onChange={(e) => setPolje(samoCifre(e.target.value))} className={`${stil.polje} tabular-nums`} />
          </label>
          <button type="submit" disabled={zauzet} className={`${stil.malo} shrink-0`}>
            {T.ukupnoSacuvaj}
          </button>
        </form>
      )}

      {ukupno && izmenaUkupno && !menjaUkupno && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              setPolje(String(ukupno));
              setPoruka(null);
              setMenjaUkupno(true);
            }}
            className={stil.veza}
          >
            {T.izmeniUkupno}
          </button>
        </div>
      )}
      {ukupno && menjaUkupno && (
        <div className="flex justify-center">
          <button type="button" onClick={() => setMenjaUkupno(false)} className={stil.veza}>
            {T.ukupnoOdustani}
          </button>
        </div>
      )}

      <p role={poruka?.greska ? "alert" : "status"} className={`min-h-5 text-sm font-medium ${poruka?.greska ? "text-bordo" : ""}`}>
        {poruka?.tekst}
      </p>
    </div>
  );
}
