import { useState } from "react";
import { Link } from "react-router-dom";
import Korica from "./Korica.jsx";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.citalac;

// Utisak povezanog čitaoca na njegovom profilu: knjiga, ocena i tekst. Tekst sa spojlerom je
// zamagljen dok se ne dodirne, i sakriven od čitača ekrana dok je zamagljen (isto kao tuđi utisci
// na stranici knjige). Koje utiske ima da vidi određuje RLS; ovde se ništa ne filtrira.
export default function UtisakCitaoca({ utisak, knjiga }) {
  const [otkriven, setOtkriven] = useState(false);
  const zamagljen = utisak.spojler && Boolean(utisak.tekst) && !otkriven;
  return (
    <li className={stil.karta}>
      <div className="flex items-center gap-3">
        <Link to={`/knjiga/${knjiga.id}`} aria-label={T.otvoriKnjigu.replace("{naslov}", knjiga.naslov)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-mali">
          <span className="block w-11 flex-none">
            <Korica knjiga={knjiga} autor={knjiga.autor} velicina="sitna" />
          </span>
          <span className="min-w-0">
            <span className="line-clamp-2 break-words text-[14.5px] font-semibold leading-tight tracking-tight">{knjiga.naslov}</span>
            {knjiga.autor && <span className="mt-0.5 line-clamp-1 text-xs text-mastilo-2">{knjiga.autor}</span>}
          </span>
        </Link>
        {utisak.ocena != null && (
          <span className="flex-none rounded-full bg-bordo-svetla px-3 py-1 text-[13px] font-bold tabular-nums text-bordo" title={T.ocena.replace("{ocena}", String(utisak.ocena))}>
            <span aria-hidden="true">{tekst.utisak.ocenaKratko.replace("{ocena}", String(utisak.ocena))}</span>
            <span className="sr-only">{T.ocena.replace("{ocena}", String(utisak.ocena))}</span>
          </span>
        )}
      </div>
      {utisak.tekst && (
        // tekst i dugme dele isto polje mreže: kratak tekst se raširi koliko i dugme, pa dugme ne prekriva ono ispod
        <div className="mt-3 grid border-l-2 border-bordo-svetla pl-3">
          <p aria-hidden={zamagljen} className={`col-start-1 row-start-1 min-w-0 whitespace-pre-line break-words text-sm leading-[1.55] ${zamagljen ? "select-none blur-md" : ""}`}>
            {utisak.tekst}
          </p>
          {zamagljen && (
            <button type="button" onClick={() => setOtkriven(true)} className="relative col-start-1 row-start-1 flex min-h-11 items-center justify-center rounded-mali text-center text-sm font-semibold text-bordo">
              <span className="flex w-full items-center justify-center gap-2 rounded-srednji bg-pozadina px-3 py-2">
                <svg viewBox="0 0 24 24" className="size-5 flex-none fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 4l16 16M10 6.2A9.7 9.7 0 0112 6c5.5 0 9 6 9 6a15 15 0 01-2.6 3.2M6.3 7.8C4.2 9.4 3 12 3 12s3.5 6 9 6c1.3 0 2.5-.3 3.5-.8M10 10a2.8 2.8 0 004 4" />
                </svg>
                {T.spojler}
              </span>
            </button>
          )}
        </div>
      )}
      {utisak.spojler && utisak.tekst && otkriven && (
        <button type="button" onClick={() => setOtkriven(false)} className={`${stil.malo} mt-2`}>
          {T.sakrijSpojler}
        </button>
      )}
    </li>
  );
}
