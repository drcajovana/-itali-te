import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Beleske from "../components/Beleske.jsx";
import DugmeNazad from "../components/DugmeNazad.jsx";
import Korica from "../components/Korica.jsx";
import PreporuciCitaocu from "../components/PreporuciCitaocu.jsx";
import StanjePolice from "../components/StanjePolice.jsx";
import Utisci from "../components/Utisci.jsx";
import { useAuth } from "../lib/auth-context.js";
import { ucitajKnjigu } from "../lib/knjige.js";
import { prosecnaOcena } from "../lib/polica-logika.js";
import { ucitajOcenu } from "../lib/polica.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import { jeBibliotekar } from "../lib/uloge.js";

const T = tekst.knjigaEkran;

function Red({ naziv, children }) {
  return (
    <div className="flex justify-between gap-4 border-b border-linija py-3 text-sm last:border-b-0">
      <dt className="text-mastilo-2">{naziv}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
    </div>
  );
}

// Povratak na ekran sa kog je član došao (polica ili pretraga); kad je stranica otvorena direktno, na početnu.
function Nazad() {
  const navigate = useNavigate();
  const lokacija = useLocation();
  // pt-4: da preliv ispod zaglavlja ne prekrije vrh dugmeta
  return (
    <div className="pt-4">
      <DugmeNazad natpis={T.nazad} onClick={() => (lokacija.key === "default" ? navigate("/") : navigate(-1))} />
    </div>
  );
}

// Opis knjige: tri reda, a „Прикажи цео опис" se pojavljuje samo kad ima još teksta.
function Opis({ children }) {
  const polje = useRef(null);
  const [dugacak, setDugacak] = useState(false);
  const [ceo, setCeo] = useState(false);

  useEffect(() => {
    const el = polje.current;
    const posmatrac = new ResizeObserver(() => {
      if (el.classList.contains("line-clamp-3")) setDugacak(el.scrollHeight > el.clientHeight + 1);
    });
    posmatrac.observe(el);
    return () => posmatrac.disconnect();
  }, []);

  return (
    <div className="mt-5">
      <p ref={polje} className={`text-[15px] leading-relaxed text-mastilo-2 ${ceo ? "" : "line-clamp-3"}`}>
        {children}
      </p>
      {dugacak && (
        <button type="button" aria-expanded={ceo} onClick={() => setCeo((v) => !v)} className="inline-flex min-h-11 items-center text-sm font-semibold text-bordo">
          {ceo ? T.opisManje : T.opisVise}
        </button>
      )}
    </div>
  );
}

function KnjigaSadrzaj({ id }) {
  const { clan } = useAuth();
  const [stanje, setStanje] = useState({ ucitava: true, knjiga: null, greska: false });
  const [ocena, setOcena] = useState(undefined); // red iz pogleda ocene_knjiga; null: nema utisaka
  const [osveziOcenu, setOsveziOcenu] = useState(0);

  useEffect(() => {
    let otkazano = false;
    ucitajKnjigu(id)
      .then((knjiga) => !otkazano && setStanje({ ucitava: false, knjiga, greska: false }))
      .catch((e) => {
        console.error("učitavanje knjige:", e);
        if (!otkazano) setStanje({ ucitava: false, knjiga: null, greska: true });
      });
    return () => {
      otkazano = true;
    };
  }, [id]);

  // Prosečna ocena: pogled ocene_knjiga je security_invoker, pa se računa od utisaka koje RLS pokazuje.
  useEffect(() => {
    let otkazano = false;
    ucitajOcenu(id)
      .then((r) => !otkazano && setOcena(r))
      .catch((e) => {
        console.error("prosečna ocena:", e);
        if (!otkazano) setOcena(null);
      });
    return () => {
      otkazano = true;
    };
  }, [id, osveziOcenu]);

  const { ucitava, knjiga, greska } = stanje;
  if (ucitava) return <p className="pt-2 text-base text-mastilo-2">{tekst.opste.ucitava}</p>;
  if (greska || !knjiga) {
    return (
      <>
        <p role="alert" className="pt-2 text-base font-medium text-bordo">
          {greska ? T.greska : T.nijeNadjena}
        </p>
        <div className="mt-3">
          <Nazad />
        </div>
      </>
    );
  }

  const prosek = prosecnaOcena(ocena);
  const poreklo = jeBibliotekar(clan?.uloga) && knjiga.korice_izvor === "preuzeto" && knjiga.korice_poreklo;

  return (
    <>
      <Nazad />

      {/* zaglavlje: korica levo, a desno naslov, autor, izdavač i prosečna ocena, pa se polica vidi bez skrolovanja;
          kad za tekst nema mesta (vrlo uzak telefon, uvećana slova), prelazi ispod korice */}
      <div className="mt-4 flex flex-wrap items-start gap-4">
        <Korica knjiga={knjiga} autor={knjiga.autor} velicina="zaglavlje" />
        <div className="min-w-[10rem] flex-1">
          <h1 className="break-words font-naslov text-[22px] font-bold leading-[1.18] tracking-[-0.025em]">{knjiga.naslov}</h1>
          <p className="mt-1 text-sm text-mastilo-2">{knjiga.autor || tekst.pretraga.knjiga.bezAutora}</p>
          {(knjiga.izdavac || knjiga.godina || knjiga.zanrovi?.length > 0) && (
            <p className="mt-1 text-[12.5px] text-mastilo-2">{[[knjiga.izdavac, knjiga.godina].filter(Boolean).join(", "), knjiga.zanrovi?.join(", ")].filter(Boolean).join(" · ")}</p>
          )}
          <p className="mt-3" aria-label={T.ocenaNaslov}>
            {prosek ? (
              <span className="inline-flex flex-wrap items-center gap-x-2 rounded-srednji bg-bordo-svetla px-3 py-1.5 text-bordo">
                <svg viewBox="0 0 24 24" className="size-[18px] flex-none fill-current" aria-hidden="true">
                  <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
                </svg>
                <span className="font-naslov text-[16px] font-bold tracking-[-0.02em]">{T.ocenaVrednost.replace("{ocena}", prosek)}</span>
                <span className="text-[11.5px] tabular-nums">({T.ocenaBroj.replace("{n}", String(ocena.broj_ocena))})</span>
              </span>
            ) : (
              <span className="text-sm text-mastilo-2">{ocena === undefined ? "" : T.ocenaNema}</span>
            )}
          </p>
        </div>
      </div>

      {knjiga.opis && <Opis>{knjiga.opis}</Opis>}

      {/* korice se menjaju samo u kartici Biblioteka (Све књиге i unos), ne na stranici knjige */}
      <StanjePolice knjiga={knjiga} />

      {/* privatne beleške i citati: vidi ih samo član (migracija 0036) */}
      <Beleske knjigaId={knjiga.id} />

      <Utisci knjigaId={knjiga.id} naPromenjeno={() => setOsveziOcenu((n) => n + 1)}>
        {/* Preporuči čitaocu: povezani čitaoci (nadimci iz pogleda moje_veze), preporuka ide u tabelu preporuke */}
        <PreporuciCitaocu knjigaId={knjiga.id} />
      </Utisci>

      {/* bez ijednog podatka karte nema (ne ostaje prazna bela traka) */}
      {(knjiga.isbn || knjiga.signatura || poreklo) && (
        <section className="mt-7" aria-label={T.podaci}>
          <dl className={`${stil.karta} py-1`}>
            {knjiga.isbn && <Red naziv={T.isbn}>{knjiga.isbn}</Red>}
            {knjiga.signatura && <Red naziv={T.signatura}>{knjiga.signatura}</Red>}
            {poreklo && (
              <Red naziv={T.koricaPoreklo}>
                <a href={knjiga.korice_poreklo} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center break-all text-bordo underline">
                  {new URL(knjiga.korice_poreklo).hostname.replace(/^www\./, "")}
                </a>
              </Red>
            )}
          </dl>
        </section>
      )}
    </>
  );
}

export default function Knjiga() {
  const { id } = useParams();
  // key: pri prelasku sa knjige na knjigu stanje se učitava iznova
  return <KnjigaSadrzaj key={id} id={id} />;
}
