import { useEffect, useRef, useState } from "react";
import { useAuth } from "../lib/auth-context.js";
import { GreskaApija } from "../lib/api.js";
import { NAJDUZA_NAPOMENA, urediNapomenu } from "../lib/citaoci-logika.js";
import { posaljiPreporuku } from "../lib/citaoci.js";
import { pretraziNasuBazu } from "../lib/knjige.js";
import { ucitajPolicu } from "../lib/polica.js";
import { grupisiPolicu } from "../lib/polica-logika.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import Korica from "./Korica.jsx";

const T = tekst.preporuka;
const STANJA = ["procitano", "citam", "zelim"]; // redom kojim se nude: preporučuje se najčešće pročitano
const NATPISI = tekst.pretraga.polica.kratko;
// Koliko korica se vidi pre „Прикажи све" (tri reda na telefonu), kao na profilu čitaoca.
const PRIKAZ = 9;

// Mreža korica za izbor: dodir bira knjigu, izabrana ima okvir i kvačicu. Naziv dugmeta je naslov i autor.
function Mreza({ knjige, izabrana, onIzbor }) {
  const [sve, setSve] = useState(false);
  const prikazane = sve ? knjige : knjige.slice(0, PRIKAZ);
  return (
    <div>
      <ul className="grid grid-cols-3 gap-x-[13px] gap-y-4 md:grid-cols-5" aria-label={T.izaberi}>
        {prikazane.map((k) => {
          const ova = izabrana?.id === k.id;
          return (
            <li key={k.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={ova}
                aria-label={[k.naslov, k.autor].filter(Boolean).join(", ")}
                onClick={() => onIzbor(k)}
                className="flex min-h-11 w-full flex-col rounded-mali text-left transition active:scale-[.97]"
              >
                <span className={`relative block w-full rounded-mali ${ova ? "outline-3 outline-offset-2 outline-bordo" : ""}`}>
                  <Korica knjiga={k} autor={k.autor} velicina="puna" />
                  {ova && (
                    <span className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-bordo text-white" aria-hidden="true">
                      <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-[2.6]" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </span>
                  )}
                </span>
                <span className="mt-2 line-clamp-2 break-words text-[12.5px] font-medium leading-tight">{k.naslov}</span>
                {k.autor && <span className="mt-0.5 line-clamp-1 text-[11px] text-mastilo-2">{k.autor}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {knjige.length > PRIKAZ && (
        <div className="mt-3 flex justify-center">
          <button type="button" onClick={() => setSve((s) => !s)} aria-expanded={sve} className={stil.malo}>
            {sve ? tekst.citalac.prikaziManje : tekst.citalac.prikaziSve.replace("{n}", String(knjige.length))}
          </button>
        </div>
      )}
    </div>
  );
}

// Preporuka knjige jednom povezanom čitaocu (profil čitaoca): knjiga sa MOJE police ili iz
// pretrage naše baze, uz kratku napomenu (najviše 280 znakova). Upis štiti RLS: preporuka se može
// upisati samo ako smo povezani; ovde se to ne proverava.
export default function PreporuciKnjigu({ primalacId, nadimak, onZatvori }) {
  const { clan } = useAuth();
  const [izvor, setIzvor] = useState("polica"); // "polica" | "pretraga"
  const [polica, setPolica] = useState({ ucitava: true, redovi: [] });
  const [stanje, setStanje] = useState(null); // koja lista sa police se gleda; null: prva koja nije prazna
  const [menjam, setMenjam] = useState(false); // knjiga je izabrana, ali se spisak ponovo gleda („Промени")
  const [upit, setUpit] = useState("");
  const [rezultati, setRezultati] = useState(null); // null: još se nije tražilo
  const [trazi, setTrazi] = useState(false);
  const [knjiga, setKnjiga] = useState(null);
  const [napomena, setNapomena] = useState("");
  const [zauzet, setZauzet] = useState(false);
  const [poruka, setPoruka] = useState(null);
  const forma = useRef(null);
  const promeni = useRef(null);

  useEffect(() => {
    let otkazano = false;
    ucitajPolicu(clan.id)
      .then((redovi) => !otkazano && setPolica({ ucitava: false, redovi }))
      .catch((e) => {
        console.error("polica za preporuku:", e);
        if (!otkazano) setPolica({ ucitava: false, redovi: [] });
      });
    return () => {
      otkazano = true;
    };
  }, [clan.id]);

  // posle sklapanja ili otvaranja spiska visina forme se naglo menja, pa se vraća na njen vrh (scroll-mt: ispod gornje trake)
  const naVrh = (posle) =>
    requestAnimationFrame(() => {
      forma.current?.scrollIntoView({ block: "start" });
      posle?.();
    });

  function izaberi(k) {
    setKnjiga(k);
    setMenjam(false);
    setPoruka(null);
    naVrh(() => promeni.current?.focus({ preventScroll: true }));
  }

  async function trazi_(e) {
    e.preventDefault();
    if (trazi || upit.trim().length < 2) return;
    setTrazi(true);
    try {
      setRezultati(await pretraziNasuBazu(upit.trim()));
    } catch (err) {
      console.error("pretraga za preporuku:", err);
      setRezultati([]);
    }
    setTrazi(false);
  }

  async function posalji(e) {
    e.preventDefault();
    if (zauzet || !knjiga) return;
    const n = urediNapomenu(napomena);
    if (!n.ok) return setPoruka({ tekst: T.napomenaPredugo, greska: true });
    setZauzet(true);
    setPoruka(null);
    try {
      await posaljiPreporuku(clan.id, primalacId, knjiga.id, n.vrednost);
      setPoruka({ tekst: T.poslato.replace("{nadimak}", nadimak) });
      setKnjiga(null);
      setNapomena("");
      naVrh();
    } catch (err) {
      console.error("preporuka:", err?.kod ?? err?.code);
      const kod = err instanceof GreskaApija ? err.kod : null;
      setPoruka({ tekst: kod === "vec_poslato" ? T.vecPoslato : kod === "nije_povezan" ? T.nijePovezan : T.greska, greska: true });
    }
    setZauzet(false);
  }

  const grupe = grupisiPolicu(polica.redovi);
  const neprazna = STANJA.filter((x) => grupe[x].length > 0);
  const otvorena = neprazna.includes(stanje) ? stanje : neprazna[0];
  const lista = izvor === "polica" ? (otvorena ? grupe[otvorena].map((r) => r.knjiga) : []) : (rezultati ?? []);
  const bira = !knjiga || menjam;
  const obavestenje = poruka && (
    <p role={poruka.greska ? "alert" : "status"} className={`text-sm font-medium ${poruka.greska ? "text-bordo" : "rounded-srednji bg-bordo-svetla px-3 py-2 text-bordo"}`}>
      {poruka.tekst}
    </p>
  );

  return (
    <form ref={forma} onSubmit={posalji} className={`${stil.karta} mt-4 scroll-mt-24 space-y-4`} noValidate>
      <h2 className="font-naslov text-[17px] font-bold">{T.naslov}</h2>

      {bira ? (
        <>
          {obavestenje}
          <div role="group" aria-label={T.izaberi} className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={izvor === "polica"} onClick={() => setIzvor("polica")} className={`${stil.cip} justify-center text-center`}>
              {T.saPolice}
            </button>
            <button type="button" aria-pressed={izvor === "pretraga"} onClick={() => setIzvor("pretraga")} className={`${stil.cip} justify-center text-center`}>
              {T.izPretrage}
            </button>
          </div>

          {izvor === "polica" && neprazna.length > 0 && (
            <div role="group" aria-label={T.saPolice} className="flex flex-wrap gap-1.5 text-center">
              {neprazna.map((x) => (
                <button
                  key={x}
                  type="button"
                  aria-pressed={otvorena === x}
                  onClick={() => setStanje(x)}
                  className="flex min-h-12 min-w-min flex-1 basis-0 flex-col items-center justify-center rounded-srednji border border-linija px-1 py-1.5 text-[13px] font-semibold leading-tight text-mastilo-2 transition aria-pressed:border-bordo aria-pressed:bg-bordo aria-pressed:text-white"
                >
                  {NATPISI[x]}
                  <span className="text-xs font-medium tabular-nums opacity-80">{grupe[x].length}</span>
                </button>
              ))}
            </div>
          )}

          {izvor === "pretraga" && (
            <div className="flex gap-2">
              <input
                type="search"
                aria-label={T.pretragaPolje}
                placeholder={T.pretragaPolje}
                autoComplete="off"
                value={upit}
                onChange={(e) => setUpit(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && trazi_(e)}
                className={`${stil.polje} min-w-0 flex-1`}
              />
              <button type="button" onClick={trazi_} disabled={trazi} className={`${stil.okvirno} w-auto! shrink-0 px-4 text-sm`}>
                {trazi ? T.trazim : T.pretrazi}
              </button>
            </div>
          )}

          {izvor === "polica" && !polica.ucitava && neprazna.length === 0 && <p className="text-sm text-mastilo-2">{T.nemaPolice}</p>}
          {izvor === "pretraga" && rezultati && rezultati.length === 0 && <p className="text-sm text-mastilo-2">{T.nemaRezultata}</p>}

          {/* ključ: druga lista ili druga pretraga ponovo počinje od prvih devet */}
          {lista.length > 0 && <Mreza key={izvor === "polica" ? otvorena : lista[0].id} knjige={lista} izabrana={knjiga} onIzbor={izaberi} />}
        </>
      ) : (
        <>
          <div className="flex gap-3 rounded-srednji bg-bordo-svetla p-3">
            <Korica knjiga={knjiga} autor={knjiga.autor} velicina="sitna" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-naslov text-[15px] font-bold leading-tight">{knjiga.naslov}</p>
              {knjiga.autor && <p className="mt-0.5 text-[13px] text-mastilo-2">{knjiga.autor}</p>}
              <button
                ref={promeni}
                type="button"
                onClick={() => {
                  setMenjam(true);
                  setPoruka(null);
                  naVrh();
                }}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-bordo underline underline-offset-4"
              >
                {T.promeni}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="napomena-preporuke" className="text-sm font-medium text-mastilo-2">
              {T.napomena}
            </label>
            <textarea id="napomena-preporuke" rows={3} maxLength={NAJDUZA_NAPOMENA} value={napomena} onChange={(e) => setNapomena(e.target.value)} className={`${stil.polje} mt-1.5 min-h-20`} />
            <p className="mt-1 text-xs tabular-nums text-mastilo-2">{T.napomenaBroj.replace("{n}", String(napomena.length))}</p>
          </div>

          {obavestenje}
        </>
      )}

      <div className="space-y-1">
        {!bira && (
          <button type="submit" disabled={zauzet} className={`${stil.veliko} sm:w-full`}>
            {zauzet ? T.saljem : T.posalji}
          </button>
        )}
        <div className="flex justify-center">
          <button type="button" disabled={zauzet} onClick={onZatvori} className={stil.veza}>
            {T.odustani}
          </button>
        </div>
      </div>
    </form>
  );
}
