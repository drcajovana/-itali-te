import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth-context.js";
import { brojStrane, formatDatum, NAJVISE_STRANA, prikazaniNapredak, unosStrane } from "../lib/polica-logika.js";
import { postaviNapredak, postaviStanje, ucitajRedPolice, ukloniSaPolice } from "../lib/polica.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import TrakaNapretka from "./TrakaNapretka.jsx";

const T = tekst.knjigaEkran.polica;
const STANJA = ["zelim", "citam", "procitano"];

// Ikone tri stanja (24×24, linijske): obeleživač, otvorena knjiga, kvačica u krugu.
const IKONE = {
  zelim: <path d="M6.5 4h11v16l-5.5-4-5.5 4z" />,
  citam: <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" />,
  procitano: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.3 12.3l2.5 2.5 4.9-5.2" />
    </>
  ),
};

const stranaOd = (n, ukupno) => T.stranaOd.replace("{n}", String(n)).replace("{ukupno}", String(ukupno));
const uPolje = (v) => (v == null ? "" : String(v));
const samoCifre = (v) => v.replace(/\D/g, "").slice(0, String(NAJVISE_STRANA).length);

// Stanje knjige na MOJOJ polici (Želim, Čitam, Pročitano) kao tri pločice sa ikonom, napredak po stranici (unos se otvara na
// „Промени", a dok broj strana nije upisan stoji otvoren) i „Označi kao pročitano". Uklanjanje je običan link, uz potvrdu.
export default function StanjePolice({ knjiga }) {
  const { clan } = useAuth();
  const [red, setRed] = useState(undefined); // undefined: učitava se; null: knjige nema na polici
  const [strana, setStrana] = useState("");
  const [ukupno, setUkupno] = useState("");
  const [zauzet, setZauzet] = useState(false);
  const [poruka, setPoruka] = useState(null); // { tekst, greska }
  const [uklanjanje, setUklanjanje] = useState(false); // pitanje „Уклонити књигу са полице?" je otvoreno
  const [uredjujeStranu, setUredjujeStranu] = useState(false); // klizač i polja za stranu su otvoreni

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
      setUredjujeStranu(false);
    }, T.sacuvano);

  const sacuvajNapredak = () => {
    const unos = unosStrane(strana, ukupno);
    if (!unos.ok) return setPoruka({ tekst: T.straneGreske[unos.razlog], greska: true });
    return uradi(
      async () => {
        setRed(await postaviNapredak(red.id, unos.polja));
        setUredjujeStranu(false);
      },
      T.sacuvano,
      T.napredakGreska
    );
  };

  // zatvaranje bez čuvanja vraća sačuvane vrednosti
  const prebaciUnos = () => {
    if (uredjujeStranu) {
      setStrana(uPolje(red.strana));
      setUkupno(uPolje(red.ukupno_strana));
    }
    setPoruka(null);
    setUredjujeStranu(!uredjujeStranu);
  };

  const brojUkupno = brojStrane(ukupno, 1); // klizač se pojavljuje tek kad se zna koliko strana ima knjiga
  const naKlizacu = Math.min(brojStrane(strana) ?? 0, brojUkupno ?? 0);
  const imaUkupno = Boolean(red?.ukupno_strana); // sačuvan broj strana
  const otvorenUnos = !imaUkupno || uredjujeStranu;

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
        <div role="group" aria-label={T.grupa} className="grid grid-cols-3 gap-2">
          {STANJA.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={red?.status === s}
              disabled={zauzet}
              onClick={() => promeni(s)}
              className="flex min-h-14 flex-col items-center justify-center gap-1.5 rounded-srednji bg-pozadina px-1 py-3 text-center text-[13px] font-semibold leading-tight text-mastilo-2 transition hover:bg-bordo-svetla hover:text-bordo active:scale-[.97] disabled:opacity-60 aria-pressed:bg-bordo aria-pressed:text-white aria-pressed:shadow-senka"
            >
              <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {IKONE[s]}
              </svg>
              {T.stanja[s]}
            </button>
          ))}
        </div>
        {red === null && <p className="text-sm text-mastilo-2">{T.nijeNaPolici}</p>}

        {red?.status === "citam" && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">{T.napredak}</h3>
            <TrakaNapretka procenat={prikazaniNapredak(red)} oznaka={T.napredak} />
            {imaUkupno && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm tabular-nums text-mastilo-2">{uredjujeStranu && brojUkupno !== null ? stranaOd(naKlizacu, brojUkupno) : stranaOd(red.strana ?? 0, red.ukupno_strana)}</p>
                <button type="button" aria-expanded={uredjujeStranu} onClick={prebaciUnos} className={stil.malo}>
                  {uredjujeStranu ? T.zatvori : T.promeni}
                </button>
              </div>
            )}
            {otvorenUnos && brojUkupno === null && <p className="text-sm text-mastilo-2">{T.upisiteUkupno}</p>}
            {otvorenUnos && brojUkupno !== null && (
              <>
                {/* kad stoji red sa „Промени", isti tekst se već vidi iznad */}
                <label className={imaUkupno ? "sr-only" : "block text-sm font-medium tabular-nums"} htmlFor="strana-klizac">
                  {stranaOd(naKlizacu, brojUkupno)}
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
            {otvorenUnos && (
              <>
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
              </>
            )}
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
          <button type="button" disabled={zauzet} onClick={() => setUklanjanje(true)} className="mx-auto flex min-h-11 items-center px-3 text-sm font-medium text-mastilo-2 underline underline-offset-4 transition hover:text-bordo disabled:opacity-60">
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
