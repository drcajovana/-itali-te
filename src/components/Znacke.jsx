import { znacke } from "../lib/godina-logika.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.citalackaGodina.znacke;

// Ikone u stilu ostatka aplikacije (24 px, linija 1,7, bez ispune; vidi PlociceStanja.jsx).
const IKONE = {
  prva: <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" />,
  pet: <path d="M3.5 5h4v14h-4zM9 5h4v14H9zM14.8 6.2l3.9-1 3 13.6-3.9 1z" />,
  deset: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1.5A3 3 0 0 0 8 10.5M16 6h3v1.5a3 3 0 0 1-3 3M12 13v4M9 20h6M10 17h4" />,
  dvadesetPet: <path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z" />,
  zanrovi: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.2 8.8l-1.8 4.6-4.6 1.8 1.8-4.6z" />
    </>
  ),
  cilj: <path d="M6 20V4M6 5h11l-2 3.5 2 3.5H6" />,
};

// Značke: računaju se iz police i cilja (ništa se ne čuva), vidi ih samo sam član. Stečene su zlatne, ostale isprekidane sa brojem koji fali.
export default function Znacke({ podaci }) {
  const lista = znacke(podaci.redovi, podaci.ciljevi);

  return (
    <>
      <h2 className={stil.odeljak}>{T.naslov}</h2>
      <section aria-label={T.naslov} className={`${stil.karta} space-y-4`}>
        <p className="text-sm text-mastilo-2">{T.uvod}</p>
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4">
          {lista.map((z) => (
            <li key={z.kljuc} className="flex flex-col items-center gap-1.5 text-center">
              <span
                className={`flex size-14 items-center justify-center rounded-full ${z.stekla ? "bg-zlato-svetlo text-zlato" : "border border-dashed border-mastilo-3 text-mastilo-3"}`}
              >
                <svg viewBox="0 0 24 24" className="size-6 flex-none fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {IKONE[z.kljuc]}
                </svg>
              </span>
              <span className={`text-[13px] font-semibold leading-tight ${z.stekla ? "text-mastilo" : "text-mastilo-2"}`}>{T.nazivi[z.kljuc]}</span>
              {!z.stekla && z.vrsta !== "cilj" && <span className="text-xs text-mastilo-2">{T.jos.replace("{n}", String(z.fali))}</span>}
              <span className="sr-only">
                {T.opisi[z.kljuc]}. {z.stekla ? T.stekla : T.nijeStekla}.
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
