import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { popuni } from "../lib/prijave-logika.js";
import { ucitajBrojOtvorenih } from "../lib/prijave.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.osoblje;

const STAVKE = [
  { putanja: "/bibliotekar/unos", kljuc: "unos" },
  { putanja: "/bibliotekar/knjige", kljuc: "knjige" },
  { putanja: "/bibliotekar/clanovi", kljuc: "clanovi" },
  { putanja: "/bibliotekar/nabavka", kljuc: "nabavka" },
  { putanja: "/bibliotekar/utisak", kljuc: "pult" },
  { putanja: "/bibliotekar/prijave", kljuc: "prijave" },
];

// Linijske ikone kartica (24×24, isti potez kao u donjoj navigaciji).
const IKONE = {
  unos: <path d="M12 5.5v13M5.5 12h13" />,
  knjige: <path d="M4 4h4v16H4zM8 4h4v16H8zM13.6 5.2l3.9-1 3.6 14.6-3.9 1z" />,
  clanovi: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19c0-3.2 2.5-5.2 5.5-5.2s5.5 2 5.5 5.2M16 6.2a3 3 0 010 5.6M18 14.4c2 .6 3.2 2.1 3.2 4.3" />
    </>
  ),
  nabavka: <path d="M6 8h12l1 12H5zM9 10V7a3 3 0 016 0v3" />,
  pult: <path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16zM13.5 6.5l4 4" />,
  prijave: <path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5" />,
};

// Početni ekran za bibliotekare i administratore: šest alata kao kartice sa ikonom i nazivom, dve u redu na telefonu,
// tri na tabletu i računaru. Uz „Пријаве" stoji broj nerešenih (greška pri učitavanju je tiha: broj samo izostane).
export default function BibliotekarPocetna() {
  const [otvorene, setOtvorene] = useState(0);

  useEffect(() => {
    let otkazano = false;
    ucitajBrojOtvorenih()
      .then((n) => !otkazano && setOtvorene(n))
      .catch(() => {});
    return () => {
      otkazano = true;
    };
  }, []);

  return (
    <>
      <h1 className={`${stil.naslov} pt-2`}>{T.naslov}</h1>
      <p className={stil.uvod}>{T.uvod}</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {STAVKE.map((s) => (
          <li key={s.kljuc} className="flex">
            <Link
              to={s.putanja}
              className={`${stil.karta} relative flex aspect-square w-full flex-col items-center justify-center gap-3 text-center transition hover:bg-bordo-svetla/40 active:scale-[.97] md:aspect-auto md:min-h-44`}
            >
              <span className="flex size-14 flex-none items-center justify-center rounded-full bg-bordo-svetla text-bordo">
                <svg viewBox="0 0 24 24" className="size-7 fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {IKONE[s.kljuc]}
                </svg>
              </span>
              <span className="font-naslov text-base font-bold leading-snug tracking-tight text-bordo">{T[s.kljuc].naslov}</span>
              {/* broj je u uglu, pa ne menja visinu kartice */}
              {s.kljuc === "prijave" && otvorene > 0 && (
                <>
                  <span aria-hidden="true" className="absolute right-3 top-3 flex h-6 min-w-6 items-center justify-center rounded-full bg-bordo px-1.5 text-xs font-semibold text-white">
                    {otvorene}
                  </span>
                  <span className="sr-only">{popuni(T.otvorene, { n: otvorene })}</span>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
