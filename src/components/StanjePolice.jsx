import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth-context.js";
import { brojStrane, formatDatum, NAJVISE_STRANA, prikazaniNapredak, unosStrane } from "../lib/polica-logika.js";
import { postaviNapredak, postaviStanje, ucitajRedPolice, ukloniSaPolice } from "../lib/polica.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import TrakaNapretka from "./TrakaNapretka.jsx";

const T = tekst.knjigaEkran.polica;
const STANJA = ["zelim", "citam", "procitano"];

const uPolje = (v) => (v == null ? "" : String(v));
const samoCifre = (v) => v.replace(/\D/g, "").slice(0, String(NAJVISE_STRANA).length);

// Stanje knjige na MOJOJ polici (Želim, Čitam, Pročitano), napredak po stranici i „Označi kao pročitano".
export default function StanjePolice({ knjiga }) {
  const { clan } = useAuth();
  const [red, setRed] = useState(undefined); // undefined: učitava se; null: knjige nema na polici
  const [strana, setStrana] = useState("");
  const [ukupno, setUkupno] = useState("");
  const [zauzet, setZauzet] = useState(false);
  const [poruka, setPoruka] = useState(null); // { tekst, greska }
  const [uklanjanje, setUklanjanje] = useState(false); // pitanje „Уклонити књигу са полице?" je otvoreno

  useEffect(() => {
    let otkazano = false;
    ucitajRedPolice(clan.id, knjiga.id)
      .then((r) => {
        if (otkazano) return;
        setRed(r);
        setStrana(uPolje(r?.strana));
        setUkupno(uPolje(r?.ukupno_strana));
      })
      .catch((e) => {
        console.error("učitavanje police:", e);
        if (!otkazano) {
          setRed(null);
          setPoruka({ tekst: T.greska, greska: true });
        }
      });
    return () => {
      otkazano = true;
    };
  }, [clan.id, knjiga.id]);

  async function uradi(posao, poruci = null, greska = T.greska) {
    if (zauzet) return;
    setZauzet(true);
    setPoruka(null);
    try {
      await posao();
      if (poruci) setPoruka({ tekst: poruci });
    } catch (e) {
      console.error("polica:", e);
      setPoruka({ tekst: greska, greska: true });
    }
    setZauzet(false);
  }

  const promeni = (novo) =>
    uradi(async () => {
      const r = await postaviStanje(clan.id, knjiga.id, novo, red);
      setRed(r);
      setStrana(uPolje(r.strana));
      setUkupno(uPolje(r.ukupno_strana));
    }, T.sacuvano);

  const sacuvajNapredak = () => {
    const unos = unosStrane(strana, ukupno);
    if (!unos.ok) return setPoruka({ tekst: T.straneGreske[unos.razlog], greska: true });
    return uradi(async () => setRed(await postaviNapredak(red.id, unos.polja)), T.sacuvano, T.napredakGreska);
  };

  const brojUkupno = brojStrane(ukupno, 1); // klizač se pojavljuje tek kad se zna koliko strana ima knjiga
  const naKlizacu = Math.min(brojStrane(strana) ?? 0, brojUkupno ?? 0);

  const ukloni = () =>
    uradi(
      async () => {
        await ukloniSaPolice(red.id);
        setRed(null);
        setStrana("");
        setUkupno("");
        setUklanjanje(false);
      },
      T.uklonjeno,
      T.ukloniGreska
    );

  if (red === undefined) return <p className="mt-7 text-base text-mastilo-2">{tekst.opste.ucitava}</p>;

  return (
    <section className="mt-7" aria-labelledby="moja-polica">
      <h2 id="moja-polica" className="mb-3 font-naslov text-[15px] font-bold tracking-tight">
        {T.naslov}
      </h2>

      <div className={`${stil.karta} space-y-4`}>
        <div role="group" aria-label={T.grupa} className="flex gap-1 rounded-full bg-pozadina p-1">
          {STANJA.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={red?.status === s}
              disabled={zauzet}
              onClick={() => promeni(s)}
              className="min-h-11 flex-1 rounded-full px-1.5 text-[13px] font-medium text-mastilo-2 transition disabled:opacity-60 aria-pressed:bg-bordo aria-pressed:text-white"
            >
              {T.stanja[s]}
            </button>
          ))}
        </div>
        {red === null && <p className="text-sm text-mastilo-2">{T.nijeNaPolici}</p>}

        {red?.status === "citam" && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">{T.napredak}</h3>
            <TrakaNapretka procenat={prikazaniNapredak(red)} oznaka={T.napredak} />
            {brojUkupno === null ? (
              <p className="text-sm text-mastilo-2">{T.upisiteUkupno}</p>
            ) : (
              <>
                <label className="block text-sm font-medium tabular-nums" htmlFor="strana-klizac">
                  {T.stranaOd.replace("{n}", String(naKlizacu)).replace("{ukupno}", String(brojUkupno))}
                </label>
                <input
                  id="strana-klizac"
                  type="range"
                  min={0}
                  max={brojUkupno}
                  step={1}
                  value={naKlizacu}
                  onChange={(e) => setStrana(e.target.value)}
                  className="block h-11 w-full accent-bordo"
                />
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col justify-end gap-1 text-sm font-medium">
                {T.strana}
                <input inputMode="numeric" autoComplete="off" value={strana} onChange={(e) => setStrana(samoCifre(e.target.value))} className={`${stil.polje} tabular-nums`} />
              </label>
              <label className="flex flex-col justify-end gap-1 text-sm font-medium">
                {T.ukupnoStrana}
                <input inputMode="numeric" autoComplete="off" value={ukupno} onChange={(e) => setUkupno(samoCifre(e.target.value))} className={`${stil.polje} tabular-nums`} />
              </label>
            </div>
            <button type="button" disabled={zauzet} onClick={sacuvajNapredak} className={stil.okvirno}>
              {T.napredakSacuvaj}
            </button>
            {red.datum_pocetka && <p className="text-xs text-mastilo-2">{T.pocetak.replace("{datum}", formatDatum(red.datum_pocetka))}</p>}
          </div>
        )}

        {red?.status === "procitano" && red.datum_kraja && <p className="text-xs text-mastilo-2">{T.kraj.replace("{datum}", formatDatum(red.datum_kraja))}</p>}

        {red?.status !== "procitano" && (
          <button type="button" disabled={zauzet} onClick={() => promeni("procitano")} className={stil.veliko}>
            {T.oznaciProcitano}
          </button>
        )}

        {red && !uklanjanje && (
          <button type="button" disabled={zauzet} onClick={() => setUklanjanje(true)} className={stil.providno}>
            {T.ukloni}
          </button>
        )}
        {red && uklanjanje && (
          <div role="group" aria-label={T.ukloniPitanje} className="space-y-2 rounded-srednji border border-bordo p-3">
            <p className="text-base font-semibold">{T.ukloniPitanje}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={zauzet} onClick={ukloni} className={stil.veliko}>
                {T.ukloniDa}
              </button>
              <button type="button" disabled={zauzet} onClick={() => setUklanjanje(false)} className={stil.tiho}>
                {T.ukloniNe}
              </button>
            </div>
          </div>
        )}

        {poruka && (
          <p role={poruka.greska ? "alert" : "status"} className={`text-sm font-medium ${poruka.greska ? "text-bordo" : ""}`}>
            {poruka.tekst}
          </p>
        )}
      </div>
    </section>
  );
}
