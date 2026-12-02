import { useNavigate } from "react-router-dom";
import { Ikona, Istaknuto, Tacke, ZaglavljeDokumenta } from "../components/Dokument.jsx";
import DugmeNazad from "../components/DugmeNazad.jsx";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.uputstvo;

// Ikone idu redom odeljaka u tekst.uputstvo.odeljci: prijava, polica, traženje, napredak, utisci, čitaoci, profil.
const IKONE = [
  <>
    <rect x="7" y="3" width="10" height="18" rx="2.5" />
    <path d="M11 17.5h2" />
  </>,
  <path d="M4 5.5A1.5 1.5 0 015.5 4H10v16H5.5A1.5 1.5 0 014 18.5zM14 4h4.5A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5H14z" />,
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.6-3.6" />
  </>,
  <path d="M7 3.5h10v17l-5-3.6-5 3.6z" />,
  <path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z" />,
  <>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 19c0-3.2 2.5-5.2 5.5-5.2s5.5 2 5.5 5.2M16 6.2a3 3 0 010 5.6M18 14.4c2 .6 3.2 2.1 3.2 4.3" />
  </>,
  <>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M5 20c0-3.7 3.1-6 7-6s7 2.3 7 6" />
  </>,
];

// Strelica koja se okreće kad je odeljak otvoren.
const Strelica = () => (
  <svg viewBox="0 0 24 24" className="size-5 flex-none fill-none stroke-mastilo-3 stroke-2 transition group-open:rotate-180" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9.5l6 6 6-6" />
  </svg>
);

const SAZETAK = "flex cursor-pointer list-none items-center gap-3 rounded-velik [&::-webkit-details-marker]:hidden";

// Jedan blok teksta u odeljku: podnaslov, pasus, koraci, tačke ili savet (bilo koja kombinacija).
function Blok({ blok }) {
  return (
    <div className="space-y-2.5">
      {blok.podnaslov && <h3 className="font-naslov text-[15px] font-bold tracking-tight">{blok.podnaslov}</h3>}
      {blok.pasus && (
        <p>
          <Istaknuto>{blok.pasus}</Istaknuto>
        </p>
      )}
      {blok.koraci && (
        <ol className="space-y-2.5">
          {blok.koraci.map((k, i) => (
            <li key={k} className="flex gap-3">
              <span aria-hidden="true" className="flex size-6 flex-none items-center justify-center rounded-full bg-bordo text-xs font-bold text-white">
                {i + 1}
              </span>
              <span className="min-w-0">
                <Istaknuto>{k}</Istaknuto>
              </span>
            </li>
          ))}
        </ol>
      )}
      {blok.tacke && <Tacke stavke={blok.tacke} />}
      {blok.savet && (
        <p className="rounded-srednji bg-zlato-svetlo p-3.5">
          <Istaknuto>{blok.savet}</Istaknuto>
        </p>
      )}
    </div>
  );
}

// Uputstvo za članove (/uputstvo). Javna stranica (bez prijave), kao i pravila, da pomogne i pre prve prijave.
// Odeljci se otvaraju dodirom (obični <details>, bez skripte). Sav tekst je u tekst.js.
export default function Uputstvo() {
  const navigate = useNavigate();
  const nazad = () => (window.history.length > 1 ? navigate(-1) : navigate("/"));

  return (
    <main className="mx-auto w-full max-w-[520px] px-5 pb-12 pt-6 md:max-w-[720px]">
      <DugmeNazad natpis={T.nazad} onClick={nazad} />
      <ZaglavljeDokumenta naslov={T.naslov} uvod={T.uvod} aktivna="/uputstvo" />

      <div className="mt-5 space-y-3">
        {T.odeljci.map((o, i) => (
          <details key={o.naslov} className={`${stil.karta} group`}>
            <summary className={SAZETAK}>
              <Ikona>{IKONE[i]}</Ikona>
              <span className="min-w-0 flex-1">
                <span className="block font-naslov text-[16.5px] font-bold leading-tight tracking-tight">{o.naslov}</span>
                <span className="mt-1 block text-[13px] leading-snug text-mastilo-2">{o.opis}</span>
              </span>
              <Strelica />
            </summary>
            <div className="mt-4 space-y-4 border-t border-linija pt-4 text-[14.5px] leading-[1.6]">
              {o.blokovi.map((blok, j) => (
                <Blok key={j} blok={blok} />
              ))}
            </div>
          </details>
        ))}
      </div>

      <h2 className={stil.odeljak}>{T.pitanjaNaslov}</h2>
      <div className={`${stil.karta} divide-y divide-linija py-1`}>
        {T.pitanja.map((p) => (
          <details key={p.pitanje} className="group py-1">
            <summary className={`${SAZETAK} min-h-12 py-1.5 text-[14.5px] font-semibold`}>
              <span className="min-w-0 flex-1">{p.pitanje}</span>
              <Strelica />
            </summary>
            <p className="pb-3 pr-8 text-[14.5px] leading-[1.6] text-mastilo-2">
              <Istaknuto>{p.odgovor}</Istaknuto>
            </p>
          </details>
        ))}
      </div>
    </main>
  );
}
