import { Link } from "react-router-dom";
import { Ikona } from "./Dokument.jsx";

const IKONE = {
  "/uputstvo": <path d="M12 6.5c-2-1.5-4.8-2-8-1.6v13c3.2-.4 6 .1 8 1.6 2-1.5 4.8-2 8-1.6v-13c-3.2-.4-6 .1-8 1.6zm0 0v13" />,
  "/pravila": <path d="M12 3.5l7 2.8v5c0 4.4-3 7.6-7 9.2-4-1.6-7-4.8-7-9.2v-5zM8.8 12l2.2 2.2 4.2-4.4" />,
};

// Veliko dugme ka uputstvu ili pravilima (prijava i polica).
export default function DugmeDokumenta({ to, natpis }) {
  return (
    <Link to={to} className="flex min-h-16 items-center gap-3 rounded-velik border border-linija bg-povrsina px-4 py-3 text-[14.5px] font-semibold leading-snug text-bordo shadow-senka transition hover:bg-bordo-svetla active:scale-[.985]">
      <Ikona>{IKONE[to]}</Ikona>
      <span className="min-w-0 flex-1">{natpis}</span>
      <span aria-hidden="true" className="text-xl text-mastilo-3">
        ›
      </span>
    </Link>
  );
}
