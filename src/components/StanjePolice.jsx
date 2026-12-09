import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth-context.js";
import { formatDatum } from "../lib/polica-logika.js";
import { postaviStanje, ucitajRedPolice, ukloniSaPolice } from "../lib/polica.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import KlizacStrane from "./KlizacStrane.jsx";
import PlociceStanja from "./PlociceStanja.jsx";

const T = tekst.knjigaEkran.polica;

// Stanje knjige na MOJOJ polici (Želim, Čitam, Pročitano) kao tri pločice sa ikonom, napredak po stranici preko
// KlizacStrane (strana se čuva čim se klizač pusti) i „Označi kao pročitano". Uklanjanje je običan link, uz potvrdu.
export default function StanjePolice({ knjiga }) {
  const { clan } = useAuth();
  const [red, setRed] = useState(undefined); // undefined: učitava se; null: knjige nema na polici
  const [zauzet, setZauzet] = useState(false);
  const [poruka, setPoruka] = useState(null); // { tekst, greska }
  const [uklanjanje, setUklanjanje] = useState(false); // pitanje „Уклонити књигу са полице?" je otvoreno

  useEffect(() => {
    let otkazano = false;
    ucitajRedPolice(clan.id, knjiga.id)
      .then((r) => {
        if (otkazano) return;
        setRed(r);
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
      setRed(await postaviStanje(clan.id, knjiga.id, novo, red));
    }, T.sacuvano);

  const ukloni = () =>
    uradi(
      async () => {
        await ukloniSaPolice(red.id);
        setRed(null);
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
        <PlociceStanja oznaka={T.grupa} natpisi={T.stanja} izabrano={red?.status} onIzbor={promeni} zauzet={zauzet} />
        {red === null && <p className="text-center text-sm text-mastilo-2">{T.nijeNaPolici}</p>}

        {red?.status === "citam" && (
          <div className="space-y-3">
            <KlizacStrane red={red} onRed={setRed} izmenaUkupno />
            <button type="button" disabled={zauzet} onClick={() => promeni("procitano")} className={`${stil.veliko} sm:mx-auto`}>
              {T.oznaciProcitano}
            </button>
            {red.datum_pocetka && <p className="text-xs text-mastilo-2">{T.pocetak.replace("{datum}", formatDatum(red.datum_pocetka))}</p>}
          </div>
        )}

        {red?.status === "procitano" && red.datum_kraja && <p className="text-xs text-mastilo-2">{T.kraj.replace("{datum}", formatDatum(red.datum_kraja))}</p>}

        {red && !uklanjanje && (
          <div className="flex justify-center">
            <button type="button" disabled={zauzet} onClick={() => setUklanjanje(true)} className={stil.veza}>
              {T.ukloni}
            </button>
          </div>
        )}
        {red && uklanjanje && (
          <div role="group" aria-label={T.ukloniPitanje} className="space-y-3 rounded-srednji bg-pozadina p-3 text-center">
            <p className="text-sm font-medium">{T.ukloniPitanje}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={zauzet} onClick={() => setUklanjanje(false)} className={`${stil.okvirno} sm:w-full`}>
                {T.ukloniNe}
              </button>
              <button type="button" disabled={zauzet} onClick={ukloni} className={`${stil.veliko} sm:w-full`}>
                {T.ukloniDa}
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
