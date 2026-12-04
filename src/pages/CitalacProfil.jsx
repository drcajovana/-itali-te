import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Avatar from "../components/Avatar.jsx";
import DugmeNazad from "../components/DugmeNazad.jsx";
import PlocicaKnjige from "../components/PlocicaKnjige.jsx";
import PreporuciKnjigu from "../components/PreporuciKnjigu.jsx";
import UtisakCitaoca from "../components/UtisakCitaoca.jsx";
import { GreskaApija } from "../lib/api.js";
import { useAuth } from "../lib/auth-context.js";
import { ocenePoKnjizi, prikaznoIme, urediRazlog, utisciSaKnjigama } from "../lib/citaoci-logika.js";
import { blokiraj, javiPromenu, prijavi, raskiniVezu, ucitajPolicuCitaoca, ucitajUtiskeCitaoca, ucitajVezuSaClanom } from "../lib/citaoci.js";
import { grupisiPolicu, prikazaniNapredak } from "../lib/polica-logika.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.citalac;
const LISTE = [
  ["citam", "cita", "nemaCita"],
  ["procitano", "procitano", "nemaProcitano"],
  ["zelim", "zeli", "nemaZeli"],
];

// Koliko knjiga jedne liste se vidi pre „Прикажи све" (tri reda na telefonu); uvezena „Прочитано" ume da ima stotine.
const PRIKAZ_U_LISTI = 9;

// Red ispod pločice: napredak (samo „Чита") i ocena (ako je čitalac ima); bez ijednog podatka reda nema.
function dodatakKnjige(red, ocena) {
  const delovi = [];
  if (red.status === "citam") delovi.push(["napredakKratko", "napredak", "{n}", prikazaniNapredak(red)]);
  if (ocena != null) delovi.push(["ocenaKratko", "ocena", "{ocena}", ocena]);
  if (!delovi.length) return null;
  return {
    kratko: delovi.map(([kratko, , mesto, v]) => T[kratko].replace(mesto, String(v))).join(" · "),
    opis: delovi.map(([, pun, mesto, v]) => T[pun].replace(mesto, String(v))).join(", "),
  };
}

// Jedna lista sa police povezanog čitaoca: mreža korica (kao na mojoj polici), sa brojem knjiga u naslovu.
function Lista({ naslov, prazno, redovi, ocene }) {
  const [sve, setSve] = useState(false);
  const prikazani = sve ? redovi : redovi.slice(0, PRIKAZ_U_LISTI);
  return (
    <section aria-label={naslov}>
      <h2 className={stil.odeljak}>
        {naslov}
        {redovi.length > 0 && <span className="ml-2 font-medium tabular-nums text-mastilo-2">{redovi.length}</span>}
      </h2>
      {redovi.length === 0 ? (
        <p className="text-sm text-mastilo-2">{prazno}</p>
      ) : (
        <ul className="grid grid-cols-3 gap-x-[13px] gap-y-4 md:grid-cols-5">
          {prikazani.map((r) => (
            <li key={r.id} className="min-w-0">
              <PlocicaKnjige knjiga={r.knjiga} dodatak={dodatakKnjige(r, ocene.get(r.knjiga.id))} />
            </li>
          ))}
        </ul>
      )}
      {redovi.length > PRIKAZ_U_LISTI && (
        <div className="mt-3 flex justify-center">
          <button type="button" onClick={() => setSve((s) => !s)} aria-expanded={sve} className={stil.malo}>
            {sve ? T.prikaziManje : T.prikaziSve.replace("{n}", String(redovi.length))}
          </button>
        </div>
      )}
    </section>
  );
}

// Profil povezanog čitaoca (/citaoci/:id): nadimak, tri liste sa njegove police, njegovi utisci i radnje
// (preporuka, raskid, blokada, prijava). Sve što se vidi vraća baza (RLS); ako veza nije prihvaćena ili
// postoji blokada, upit ne vraća ništa i prikazuje se samo prazno stanje. Prava imena, brojevi karte i
// šifre poziva ovde nikad ne stižu.
export default function CitalacProfil() {
  const { id } = useParams();
  return <Profil key={id} id={id} />;
}

function Profil({ id }) {
  const { clan } = useAuth();
  const navigate = useNavigate();
  const [stanje, setStanje] = useState({ ucitava: true, veza: null, polica: [], utisci: [], knjige: new Map(), greska: false });
  const [radnja, setRadnja] = useState(null); // null | "raskini" | "blokiraj" | "prijavi" | "preporuka"
  const [razlog, setRazlog] = useState("");
  const [zauzet, setZauzet] = useState(false);
  const [poruka, setPoruka] = useState(null);

  useEffect(() => {
    let otkazano = false;
    (async () => {
      try {
        const veza = await ucitajVezuSaClanom(id);
        if (!veza) return !otkazano && setStanje({ ucitava: false, veza: null, polica: [], utisci: [], knjige: new Map(), greska: false });
        const [polica, u] = await Promise.all([ucitajPolicuCitaoca(id), ucitajUtiskeCitaoca(id)]);
        if (!otkazano) setStanje({ ucitava: false, veza, polica, utisci: u.utisci, knjige: u.knjige, greska: false });
      } catch (e) {
        console.error("profil čitaoca:", e);
        if (!otkazano) setStanje({ ucitava: false, veza: null, polica: [], utisci: [], knjige: new Map(), greska: true });
      }
    })();
    return () => {
      otkazano = true;
    };
  }, [id]);

  const { veza } = stanje;
  const nadimak = prikaznoIme(veza?.nadimak, tekst.citaoci.anonimno);

  async function uradi(posao) {
    if (zauzet) return;
    setZauzet(true);
    setPoruka(null);
    try {
      await posao();
    } catch (e) {
      console.error("radnja na profilu:", e?.kod ?? e?.code);
      setPoruka({ tekst: T.greskaRadnje, greska: true });
    }
    setZauzet(false);
  }

  const raskini = () =>
    uradi(async () => {
      await raskiniVezu(veza.id);
      javiPromenu();
      navigate("/citaoci", { replace: true });
    });

  const blokirajClana = () =>
    uradi(async () => {
      await blokiraj(clan.id, id, veza.id);
      javiPromenu();
      navigate("/citaoci", { replace: true });
    });

  async function posaljiPrijavu(e) {
    e.preventDefault();
    const r = urediRazlog(razlog);
    if (!r.ok) return setPoruka({ tekst: r.razlog === "prazno" ? T.razlogPrazno : T.razlogPredugo, greska: true });
    await uradi(async () => {
      try {
        await prijavi(clan.id, "clan", id, r.vrednost);
        setPoruka({ tekst: T.prijavljen });
        setRazlog("");
        setRadnja(null);
      } catch (err) {
        if (err instanceof GreskaApija && err.kod === "vec_prijavljeno") {
          setPoruka({ tekst: T.vecPrijavljen, greska: true });
          setRadnja(null);
        } else throw err;
      }
    });
  }

  if (stanje.ucitava) return <p className="pt-2 text-base text-mastilo-2">{T.ucitava}</p>;

  const nazad = (
    <div className="pt-4">
      <DugmeNazad natpis={T.nazad} to="/citaoci" />
    </div>
  );

  if (stanje.greska) {
    return (
      <>
        <p role="alert" className="pt-2 text-base font-medium text-bordo">
          {T.greska}
        </p>
        {nazad}
      </>
    );
  }
  // Nema veze (ili je blokada): isti prazan ekran, bez razlike.
  if (!veza) {
    return (
      <>
        {nazad}
        <p className={`${stil.karta} mt-3 text-sm text-mastilo-2`}>{T.nijePovezan}</p>
      </>
    );
  }

  const grupe = grupisiPolicu(stanje.polica, { rucniRedosled: false }); // tuđ redosled se ne prikazuje: po vremenu, kao i ranije
  const ocene = ocenePoKnjizi(stanje.utisci);
  const utisci = utisciSaKnjigama(stanje.utisci, stanje.knjige);

  return (
    <>
      {nazad}
      <div className="mt-4 flex items-center gap-3">
        <Avatar id={id} nadimak={veza.nadimak} slika={veza.slika} velika />
        <h1 className={`${stil.naslov} min-w-0 break-words`}>{nadimak}</h1>
      </div>

      <button type="button" onClick={() => setRadnja(radnja === "preporuka" ? null : "preporuka")} aria-expanded={radnja === "preporuka"} className={`${stil.veliko} mt-4 gap-2`}>
        <svg viewBox="0 0 24 24" className="size-5 flex-none fill-none stroke-current stroke-[1.8]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 3L10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z" />
        </svg>
        {tekst.preporuka.naslov}
      </button>
      {radnja === "preporuka" && <PreporuciKnjigu primalacId={id} nadimak={nadimak} onZatvori={() => setRadnja(null)} />}

      {LISTE.map(([stanjeKljuc, naslovKljuc, prazno]) => (
        <Lista key={stanjeKljuc} naslov={T[naslovKljuc]} prazno={T[prazno]} redovi={grupe[stanjeKljuc]} ocene={ocene} />
      ))}

      <section aria-label={T.utisci}>
        <h2 className={stil.odeljak}>{T.utisci}</h2>
        {utisci.length === 0 ? (
          <p className="text-sm text-mastilo-2">{T.nemaUtisaka}</p>
        ) : (
          <ul className="space-y-3">
            {utisci.map(({ utisak, knjiga }) => (
              <UtisakCitaoca key={utisak.id} utisak={utisak} knjiga={knjiga} />
            ))}
          </ul>
        )}
      </section>

      {/* radnje: tihe veze na dnu; potvrda ili prijava se otvaraju na njihovom mestu */}
      <section aria-label={T.radnje} className="mt-8 border-t border-linija pt-3">
        {poruka && (
          <p role={poruka.greska ? "alert" : "status"} className={`mb-3 text-center text-sm font-medium ${poruka.greska ? "text-bordo" : ""}`}>
            {poruka.tekst}
          </p>
        )}

        {radnja === "raskini" && (
          <div role="group" aria-label={T.raskiniPitanje.replace("{nadimak}", nadimak)} className={`${stil.karta} space-y-3 text-center`}>
            <p className="text-sm font-medium">{T.raskiniPitanje.replace("{nadimak}", nadimak)}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={zauzet} onClick={() => setRadnja(null)} className={`${stil.okvirno} sm:w-full`}>
                {T.odustani}
              </button>
              <button type="button" disabled={zauzet} onClick={raskini} className={`${stil.veliko} sm:w-full`}>
                {T.raskiniDa}
              </button>
            </div>
          </div>
        )}
        {radnja === "blokiraj" && (
          <div role="group" aria-label={T.blokirajPitanje.replace("{nadimak}", nadimak)} className={`${stil.karta} space-y-3 text-center`}>
            <p className="text-sm font-medium">{T.blokirajPitanje.replace("{nadimak}", nadimak)}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={zauzet} onClick={() => setRadnja(null)} className={`${stil.okvirno} sm:w-full`}>
                {T.odustani}
              </button>
              <button type="button" disabled={zauzet} onClick={blokirajClana} className={`${stil.veliko} sm:w-full`}>
                {T.blokirajDa}
              </button>
            </div>
          </div>
        )}
        {radnja === "prijavi" && (
          <form onSubmit={posaljiPrijavu} className={`${stil.karta} space-y-3`} noValidate>
            <p className="text-sm text-mastilo-2">{T.prijavaOpis}</p>
            <div>
              <label htmlFor="razlog-prijave" className="text-sm font-medium text-mastilo-2">
                {T.razlog}
              </label>
              <textarea id="razlog-prijave" rows={3} maxLength={300} value={razlog} onChange={(e) => setRazlog(e.target.value)} className={`${stil.polje} mt-1.5 min-h-20`} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={zauzet} onClick={() => setRadnja(null)} className={`${stil.okvirno} sm:w-full`}>
                {T.odustani}
              </button>
              <button type="submit" disabled={zauzet} className={`${stil.veliko} sm:w-full`}>
                {T.prijaviPosalji}
              </button>
            </div>
          </form>
        )}

        {!["raskini", "blokiraj", "prijavi"].includes(radnja) && (
          <div className="flex flex-wrap justify-center gap-x-4">
            <button type="button" onClick={() => setRadnja("raskini")} aria-label={T.raskini} className={stil.veza}>
              {T.raskiniKratko}
            </button>
            <button type="button" onClick={() => setRadnja("blokiraj")} className={stil.veza}>
              {T.blokiraj}
            </button>
            <button type="button" onClick={() => setRadnja("prijavi")} aria-label={T.prijavi} className={stil.veza}>
              {T.prijaviKratko}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
