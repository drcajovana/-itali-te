import { Link } from "react-router-dom";
import { stil } from "../lib/stil.js";

// Dugme „nazad" za ekrane ispod glavnih kartica: samo strelica u krugu. `natpis` se ne vidi, ali ga čita čitač
// ekrana (i pokazuje se kad se mišem stane na dugme). Sa `to` je veza, inače dugme sa `onClick`.
export default function DugmeNazad({ natpis, to, onClick }) {
  const strelica = (
    <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-[2.2]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5.5M11 6l-6 6 6 6" />
    </svg>
  );
  return to ? (
    <Link to={to} aria-label={natpis} title={natpis} className={stil.nazad}>
      {strelica}
    </Link>
  ) : (
    <button type="button" onClick={onClick} aria-label={natpis} title={natpis} className={stil.nazad}>
      {strelica}
    </button>
  );
}
