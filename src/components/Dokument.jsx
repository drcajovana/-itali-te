import { Link } from "react-router-dom";
import { tekst } from "../lib/tekst.js";

// Zajednički izgled javnih stranica za čitanje: Uputstvo (/uputstvo) i Pravila (/pravila). Samo boje iz teme.

const T = tekst.uputstvo;

const KARTICE = [
  { putanja: "/uputstvo", natpis: T.karticaUputstvo },
  { putanja: "/pravila", natpis: T.karticaPravila },
];

// Naslovna ploča sa znakom aplikacije i prekidač između dve stranice. Prekidač zamenjuje zapis u istoriji
// (replace), pa „Nazad" vraća na ekran sa kog se došlo, a ne na drugu stranicu.
export function ZaglavljeDokumenta({ naslov, uvod, aktivna }) {
  return (
    <>
      <header className="mt-4 rounded-velik bg-bordo p-6 text-white shadow-senka">
        <span className="flex size-14 items-center justify-center rounded-srednji bg-povrsina">
          <img src="/znak.svg" alt="" aria-hidden="true" width="40" height="40" className="size-10" />
        </span>
        <h1 className="mt-4 font-naslov text-[28px] font-bold leading-[1.12] tracking-[-0.035em]">{naslov}</h1>
        <p className="mt-2 text-[14.5px] leading-[1.55] text-white/85">{uvod}</p>
      </header>

      <nav aria-label={T.prebacivanje} className="mt-4 flex gap-1 rounded-full bg-povrsina p-1 shadow-senka">
        {KARTICE.map((k) => (
          <Link
            key={k.putanja}
            to={k.putanja}
            replace
            aria-current={aktivna === k.putanja ? "page" : undefined}
            className="flex min-h-11 flex-1 items-center justify-center rounded-full px-4 text-sm font-semibold text-mastilo-2 transition aria-[current=page]:bg-bordo aria-[current=page]:text-white"
          >
            {k.natpis}
          </Link>
        ))}
      </nav>
    </>
  );
}

// Krug sa linijskom ikonom (isti potez kao u donjoj navigaciji).
export function Ikona({ children }) {
  return (
    <span className="flex size-11 flex-none items-center justify-center rounded-full bg-bordo-svetla text-bordo">
      <svg viewBox="0 0 24 24" className="size-[21px] fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </span>
  );
}

// Natpisi sa ekrana su u tekstu u navodnicima „…" i ovde se ističu.
export function Istaknuto({ children }) {
  return String(children)
    .split(/(„[^”]+”)/)
    .map((deo, i) =>
      i % 2 ? (
        <strong key={i} className="font-semibold text-bordo">
          {deo}
        </strong>
      ) : (
        deo
      ),
    );
}

// Spisak sa zlatnim tačkama.
export function Tacke({ stavke }) {
  return (
    <ul className="space-y-2.5">
      {stavke.map((t) => (
        <li key={t} className="flex gap-3">
          <span aria-hidden="true" className="mt-[0.6em] size-1.5 flex-none rounded-full bg-zlato" />
          <span className="min-w-0">
            <Istaknuto>{t}</Istaknuto>
          </span>
        </li>
      ))}
    </ul>
  );
}
