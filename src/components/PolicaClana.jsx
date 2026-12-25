import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDatum, grupisiPolicu, STANJA } from "../lib/polica-logika.js";
import { ucitajKnjigeClana } from "../lib/police-clanova.js";
import { popuni } from "../lib/prijave-logika.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import Dijalog from "./Dijalog.jsx";
import Skeleton from "./Skeleton.jsx";

const T = tekst.policeClanova;
const NATPISI = tekst.knjigaEkran.polica.stanja;

// Knjige na polici jednog člana, po stanjima (ekran „Чланови”). Samo za administratora i samo za čitanje.
export default function PolicaClana({ clan, onZatvori }) {
  const [stanje, setStanje] = useState({ ucitava: true, lista: [], greska: false });

  useEffect(() => {
    let otkazano = false;
    ucitajKnjigeClana(clan.id)
      .then((lista) => !otkazano && setStanje({ ucitava: false, lista, greska: false }))
      .catch((e) => {
        console.error("polica člana:", e?.code ?? e?.message);
        if (!otkazano) setStanje({ ucitava: false, lista: [], greska: true });
      });
    return () => {
      otkazano = true;
    };
  }, [clan.id]);

  // sortiranje u grupisiPolicu je stabilno, a ovi redovi nemaju redosled ni vreme, pa u grupi ostaje poredak po naslovu
  const grupe = grupisiPolicu(stanje.lista, { rucniRedosled: false });

  return (
    <Dijalog naslov={popuni(T.policaClana, { ime: clan.ime })} onZatvori={onZatvori}>
      {stanje.ucitava && <Skeleton blokova={3} visina="h-12" razmak="mt-4" />}
      {stanje.greska && (
        <p role="alert" className="mt-4 text-sm font-medium text-bordo">
          {T.greska}
        </p>
      )}
      {!stanje.ucitava && !stanje.greska && stanje.lista.length === 0 && <p className="mt-4 text-sm text-mastilo-2">{T.praznaPolica}</p>}
      {STANJA.filter((s) => grupe[s].length > 0).map((s) => (
        <section key={s} className="mt-4">
          <h3 className="font-naslov text-[15px] font-bold tracking-tight">{popuni(T.grupa, { stanje: NATPISI[s], n: grupe[s].length })}</h3>
          <ul className="mt-1">
            {grupe[s].map((r) => (
              <li key={r.id} className="border-b border-linija last:border-b-0">
                <Link to={`/knjiga/${encodeURIComponent(r.knjiga.id)}`} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm hover:text-bordo">
                  <span className="min-w-0">
                    <span className="font-semibold">{r.knjiga.naslov}</span>
                    {r.knjiga.autor && <span className="block text-xs text-mastilo-2">{r.knjiga.autor}</span>}
                  </span>
                  {s === "procitano" && r.datum_kraja && <span className="flex-none text-xs text-mastilo-2">{formatDatum(r.datum_kraja)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button type="button" onClick={onZatvori} className={`${stil.okvirno} mt-5`}>
        {T.zatvori}
      </button>
    </Dijalog>
  );
}
