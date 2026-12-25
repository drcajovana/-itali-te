import { useEffect, useState } from "react";
import { formatDatum } from "../lib/polica-logika.js";
import { ucitajClanoveKnjige } from "../lib/police-clanova.js";
import { popuni } from "../lib/prijave-logika.js";
import { tekst } from "../lib/tekst.js";
import Skeleton from "./Skeleton.jsx";

const T = tekst.policeClanova;
const STANJA = tekst.knjigaEkran.polica.stanja;

// Ko ima knjigu na polici (dijalog na „Све књиге”). Prikazuje se samo administratoru; učitava se tek kad se dijalog otvori.
export default function ClanoviKnjige({ knjigaId }) {
  const [stanje, setStanje] = useState({ ucitava: true, lista: [], greska: false });

  useEffect(() => {
    let otkazano = false;
    ucitajClanoveKnjige(knjigaId)
      .then((lista) => !otkazano && setStanje({ ucitava: false, lista, greska: false }))
      .catch((e) => {
        console.error("članovi knjige:", e?.code ?? e?.message);
        if (!otkazano) setStanje({ ucitava: false, lista: [], greska: true });
      });
    return () => {
      otkazano = true;
    };
  }, [knjigaId]);

  return (
    <section className="mt-4" aria-labelledby="clanovi-knjige">
      <h3 id="clanovi-knjige" className="font-naslov text-[15px] font-bold tracking-tight">
        {T.kodKoga}
      </h3>
      {stanje.ucitava && <Skeleton blokova={1} visina="h-12" razmak="mt-2" />}
      {stanje.greska && (
        <p role="alert" className="mt-2 text-sm font-medium text-bordo">
          {T.greska}
        </p>
      )}
      {!stanje.ucitava && !stanje.greska && stanje.lista.length === 0 && <p className="mt-2 text-sm text-mastilo-2">{T.nikoNema}</p>}
      <ul className="mt-1 max-h-60 overflow-y-auto">
        {stanje.lista.map((r) => (
          <li key={r.id} className="flex items-baseline justify-between gap-3 border-b border-linija py-2 text-sm last:border-b-0">
            <span className="min-w-0">
              <span className="font-semibold">{r.clan.ime}</span>
              <span className="block text-xs text-mastilo-2">{popuni(tekst.clanovi.karta, { karta: r.clan.broj_kartice })}</span>
            </span>
            <span className="flex-none text-right text-mastilo-2">
              {STANJA[r.status]}
              {r.status === "procitano" && r.datum_kraja && <span className="block text-xs">{formatDatum(r.datum_kraja)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
