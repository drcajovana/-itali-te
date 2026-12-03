import { Link } from "react-router-dom";
import { stil } from "../lib/stil.js";

// Dugme „nazad" za ekrane ispod glavnih kartica: strelica i natpis. Sa `to` je veza, inače dugme sa `onClick`.
export default function DugmeNazad({ natpis, to, onClick }) {
  const sadrzaj = (
    <>
      <span aria-hidden="true" className="flex size-8 flex-none items-center justify-center rounded-full bg-bordo text-white">
        <svg viewBox="0 0 24 24" className="size-[18px] fill-none stroke-current stroke-[2.4]" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5.5M11 6l-6 6 6 6" />
        </svg>
      </span>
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
