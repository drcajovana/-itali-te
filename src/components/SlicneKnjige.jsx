import { useEffect, useRef } from "react";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import Korica from "./Korica.jsx";

const T = tekst.pretraga.slicne;

// „Да ли је ово та књига?”: slične knjige nađene pri ručnom upisu (src/lib/provera-fonda.js). Član bira jednu, ostaje pri svom unosu ili se vraća.
export default function SlicneKnjige({ knjige, saljem, onIzbor, onNijedna, onNazad }) {
  const naslov = useRef(null);
  // pitanje zamenjuje formu, pa fokus prelazi na njega (čitač ekrana ga odmah pročita)
  useEffect(() => naslov.current?.focus(), []);

  return (
    <div>
      <h4 ref={naslov} tabIndex={-1} className="font-naslov text-[17px] font-bold tracking-tight outline-none">
        {T.naslov}
      </h4>
      <p className="mt-1 text-sm text-mastilo-2">{T.uvod}</p>
      <ul className="mt-3 space-y-3">
        {knjige.map((k) => {
          const izdanje = [k.izdavac, k.godina].filter(Boolean).join(", ");
          return (
            <li key={k.id} className="rounded-srednji border border-linija p-3">
              <div className="flex items-center gap-3">
                <Korica knjiga={k} autor={k.autor} velicina="red" />
                <div className="min-w-0 flex-1">
                  <p className="font-naslov text-[16px] font-bold leading-tight tracking-[-0.025em]">{k.naslov}</p>
                  <p className="mt-0.5 text-[13px] text-mastilo-2">{k.autor || tekst.pretraga.knjiga.bezAutora}</p>
                  {izdanje && <p className="text-xs text-mastilo-2 first-letter:uppercase">{izdanje}</p>}
                </div>
              </div>
              <button type="button" disabled={saljem} onClick={() => onIzbor(k)} aria-label={T.jesteNaziv.replace("{naslov}", k.naslov)} className={`${stil.malo} mt-3 w-full justify-center disabled:opacity-60`}>
                {T.jeste}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" disabled={saljem} onClick={onNijedna} className={`${stil.okvirno} mt-4 sm:w-full`}>
        {saljem ? tekst.opste.sacekajte : T.nijedna}
      </button>
      <div className="flex justify-center">
        <button type="button" disabled={saljem} onClick={onNazad} className={stil.veza}>
          {T.nazad}
        </button>
      </div>
    </div>
  );
}
