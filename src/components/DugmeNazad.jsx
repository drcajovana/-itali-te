import { Link } from "react-router-dom";
import { stil } from "../lib/stil.js";

// Dugme „nazad" za ekrane ispod glavnih kartica: strelica i natpis. Sa `to` je veza, inače dugme sa `onClick`.
export default function DugmeNazad({ natpis, to, onClick }) {
  const sadrzaj = (
    <>
      <svg viewBox="0 0 24 24" className="size-[17px] fill-none stroke-current stroke-[2.2]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14.5 5.5 8 12l6.5 6.5" />
      </svg>
      {natpis}
    </>
  );
  return to ? (
    <Link to={to} className={stil.nazad}>
      {sadrzaj}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={stil.nazad}>
      {sadrzaj}
    </button>
  );
}
