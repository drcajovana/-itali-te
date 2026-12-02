import { useNavigate } from "react-router-dom";
import { Ikona, Tacke, ZaglavljeDokumenta } from "../components/Dokument.jsx";
import DugmeNazad from "../components/DugmeNazad.jsx";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.pravila;

// Ikone idu redom odeljaka u tekst.pravila.odeljci: ko koristi, ponašanje, povezivanje, podaci, prava, pitanja, o aplikaciji.
const IKONE = [
  <>
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="M3 10h18M7 14.5h4" />
  </>,
  <path d="M12 20s-7.5-4.4-7.5-10A4 4 0 0112 7.6 4 4 0 0119.5 10c0 5.6-7.5 10-7.5 10z" />,
  <>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 19c0-3.2 2.5-5.2 5.5-5.2s5.5 2 5.5 5.2M16 6.2a3 3 0 010 5.6M18 14.4c2 .6 3.2 2.1 3.2 4.3" />
  </>,
  <>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 018 0v2.5M12 14.5v2" />
  </>,
  <path d="M12 3.5l7 2.8v5c0 4.4-3 7.6-7 9.2-4-1.6-7-4.8-7-9.2v-5zM8.8 12l2.2 2.2 4.2-4.4" />,
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.6 9.5a2.5 2.5 0 114 2c-1 .7-1.6 1.2-1.6 2.3M12 17.2v.1" />
  </>,
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5M12 7.8v.1" />
  </>,
];

// Pravila korišćenja i obaveštenje o obradi podataka (/pravila). Javna stranica (bez prijave), da je član
// može pročitati i pre prve prijave, i da je bibliotekar pokaže na pultu. Sav tekst je u tekst.js.
export default function Pravila() {
  const navigate = useNavigate();
  const nazad = () => (window.history.length > 1 ? navigate(-1) : navigate("/"));

  return (
    <main className="mx-auto w-full max-w-[520px] px-5 pb-12 pt-6 md:max-w-[720px]">
      <DugmeNazad natpis={T.nazad} onClick={nazad} />
      <ZaglavljeDokumenta naslov={T.naslov} uvod={T.uvod} aktivna="/pravila" />

      <div className="mt-5 space-y-4">
        {T.odeljci.map((o, i) => (
          <section key={o.naslov} aria-label={o.naslov} className={`${stil.karta} p-5`}>
            <div className="flex items-center gap-3">
              <Ikona>{IKONE[i]}</Ikona>
              <h2 className="font-naslov text-[17px] font-bold leading-tight tracking-tight">{o.naslov}</h2>
            </div>
            <div className="mt-4 text-[14.5px] leading-[1.6]">
              <Tacke stavke={o.tacke} />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
