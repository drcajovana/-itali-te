import { useEffect, useState } from "react";
import PlocicaKnjige from "./PlocicaKnjige.jsx";
import { ucitajSledece } from "../lib/sledece.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.sledece;

// „Шта да читам следеће": knjige istog autora i istog žanra kao ono što je član pročitao (ili novo u fondu, ako još nema pročitanih).
// Iz kataloga i sa člana sopstvene police; bez podataka drugih članova. Ako upit ne uspe ili nema predloga, blok se ne prikazuje (ne smeta polici).
export default function SledeceCitanje({ redovi }) {
  const [grupe, setGrupe] = useState([]);
  // ponovo se učitava samo kad se promeni šta je na polici (ne pri svakom pomeranju klizača napretka)
  const potpis = redovi.map((r) => `${r.knjiga.id}:${r.status}`).join(",");

  useEffect(() => {
    let otkazano = false;
    ucitajSledece(redovi)
      .then((g) => !otkazano && setGrupe(g))
      .catch((e) => {
        console.error("šta da čitam sledeće:", e);
        if (!otkazano) setGrupe([]);
      });
    return () => {
      otkazano = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [potpis]);

  if (!grupe.length) return null;
  return (
    <section className="mt-8" aria-label={T.naslov}>
      <h2 className={stil.odeljak}>{T.naslov}</h2>
      {grupe.map((g) => (
        <div key={`${g.vrsta}:${g.naziv}`} className="mt-4">
          <h3 className="text-sm font-medium text-mastilo-2">{g.vrsta === "autor" ? T.autor.replace("{autor}", g.naziv) : g.vrsta === "zanr" ? T.zanr.replace("{zanr}", g.naziv) : T.novo}</h3>
          <ul className="mt-2 grid grid-cols-3 gap-x-[13px] gap-y-4 md:grid-cols-6">
            {g.knjige.map((k) => (
              <li key={k.id} className="min-w-0">
                <PlocicaKnjige knjiga={k} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
