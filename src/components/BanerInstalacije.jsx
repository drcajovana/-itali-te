import { useState } from "react";
import { nacinTrake } from "../lib/pwa-logika.js";
import { usePwa } from "../lib/pwa-hook.js";
import { instaliraj } from "../lib/pwa.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.instalacija.traka;

// Traka na vrhu koja se SAMA pojavljuje na telefonu dok aplikacija nije instalirana (i na prijavi). Stoji u toku stranice, pa ništa ne
// prekriva. Android/Chrome: dugme koje otvara sistemski dijalog; iPhone: uputstvo; pregledač unutar Instagrama i sl.: „otvorite u
// pregledaču", jer se iz njega ne instalira. „Не сада" je sklanja do sledećeg otvaranja (ništa se ne pamti na uređaju).
export default function BanerInstalacije() {
  const pwa = usePwa();
  const [zatvorena, setZatvorena] = useState(false);
  const nacin = nacinTrake(pwa);
  if (zatvorena || nacin === "nista") return null;

  async function klik() {
    await instaliraj();
    setZatvorena(true);
  }

  return (
    <aside aria-label={T.naslov} className="mx-auto w-full max-w-[520px] px-4 pt-3">
      <div className="rounded-velik border border-linija bg-povrsina p-3 shadow-senka">
        <div className="flex items-center gap-3">
          <img src="/znak.svg" alt="" className="size-10 flex-none" />
          <div className="min-w-0 flex-1">
            <p className="font-naslov text-[15px] font-bold leading-tight">{T.naslov}</p>
            {/* uz dugme je dovoljan naslov; bez dugmeta (iPhone, pregledač unutar aplikacije) stoji šta da se uradi */}
            {nacin !== "dugme" && <p className="mt-1 text-[13px] leading-snug text-mastilo-2">{nacin === "pregledac" ? T.pregledac : T.ios}</p>}
          </div>
        </div>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={() => setZatvorena(true)} className="flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-mastilo-2">
            {T.ne}
          </button>
          {nacin === "dugme" && (
            <button type="button" onClick={klik} className="flex min-h-11 items-center rounded-full bg-bordo px-5 text-sm font-semibold text-white hover:bg-bordo-tamna">
              {T.dugme}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
