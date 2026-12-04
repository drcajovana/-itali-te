import { Link } from "react-router-dom";
import { tekst } from "../lib/tekst.js";
import Korica from "./Korica.jsx";

// Knjiga u mreži police (prototip: .mreza): korica širine kolone (naša slika → Open Library →
// gradijent-pločica, vidi Korica.jsx), naslov u dva reda i autor. Ceo element je veza (dodirna meta veća od 44 px).
// `dodatak` (profil čitaoca): kratak red ispod autora ({ kratko: ono što se vidi, opis: puna rečenica za čitač ekrana }).
export default function PlocicaKnjige({ knjiga, dodatak }) {
  const otvori = tekst.pocetna.otvori.replace("{naslov}", knjiga.naslov);
  return (
    <Link
      to={`/knjiga/${knjiga.id}`}
      aria-label={dodatak ? `${otvori}. ${dodatak.opis}` : otvori}
      className="block min-h-11 min-w-0 rounded-mali text-left"
    >
      <div className="relative">
        <Korica knjiga={knjiga} autor={knjiga.autor} velicina="puna" />
      </div>
      <span className="mt-2 line-clamp-2 break-words text-[12.5px] font-medium leading-tight">{knjiga.naslov}</span>
      {knjiga.autor && <span className="mt-0.5 line-clamp-1 text-[11px] text-mastilo-2">{knjiga.autor}</span>}
      {dodatak && <span className="mt-1 block text-[11px] font-semibold tabular-nums text-bordo">{dodatak.kratko}</span>}
    </Link>
  );
}
