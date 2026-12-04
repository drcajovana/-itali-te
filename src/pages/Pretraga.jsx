import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import RezultatKnjige from "../components/RezultatKnjige.jsx";
import { porukaGreske } from "../lib/api.js";
import { useAuth } from "../lib/auth-context.js";
import { dodajNaPolicu, dodajRucno, izLinka, pretraziGoogle, stranaPretrage } from "../lib/knjige.js";
import { priseti, zapamti } from "../lib/pretraga-pamcenje.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.pretraga;

const polje = stil.polje;
const dugme = stil.veliko;
const MIRNO = { stanje: "mirno", rezultati: [], greska: null };
// pretraga koja je bila u toku kad se otišlo sa ekrana ne vraća se kao „u toku"
const bezCekanja = (s) => (s.stanje === "trazi" ? MIRNO : s);

function Lista({ rezultati, onDodaj }) {
  return (
    <ul className="mt-3 space-y-3">
      {rezultati.map((k, i) => (
        <RezultatKnjige key={k.id ?? k.isbn ?? `${k.naslov}-${i}`} knjiga={k} onDodaj={onDodaj} />
      ))}
    </ul>
  );
}

function Odeljak({ naslov, uvod, children }) {
  return (
    <section className="mt-2">
      <h2 className={stil.odeljak}>{naslov}</h2>
      {uvod && <p className="-mt-1 mb-1 text-sm text-mastilo-2">{uvod}</p>}
      {children}
    </section>
  );
}

const Greska = ({ poruka }) =>
  poruka ? (
    <p role="alert" className="mt-3 rounded-srednji border border-bordo bg-bordo-svetla p-3 text-base font-medium text-bordo">
      {poruka}
    </p>
  ) : null;

export default function Pretraga() {
  const { clan } = useAuth();
  const dodaj = (knjiga, status) => dodajNaPolicu(clan.id, knjiga, status);

  // „Nazad" na ovaj ekran vraća ono što je bilo na njemu (pretraga-pamcenje.js)
  const { key: kljuc } = useLocation();
  const [ranije] = useState(() => priseti(kljuc, clan.id));
  const skrol = useRef(ranije?.skrol ?? 0);

  // 1. naša baza
  // ?upit=... (npr. „Otvori" sa ekrana za unos bibliotekara) odmah pokreće pretragu
  const [parametri] = useSearchParams();
  const polazniUpit = (parametri.get("upit") ?? "").trim();
  const [upit, setUpit] = useState(ranije?.upit ?? polazniUpit);
  const [trazi, setTrazi] = useState(false);
  const [nase, setNase] = useState(ranije?.nase ?? null); // { upit, rezultati, ima }
  const [jos, setJos] = useState({ trazi: false, greska: null }); // sledeća strana naše baze
  const [greskaNase, setGreskaNase] = useState(ranije?.greskaNase ?? null);
  // 2. Google Books
  const [google, setGoogle] = useState(ranije?.google ?? MIRNO);
  // 3. link
  const [adresa, setAdresa] = useState(ranije?.adresa ?? "");
  const [link, setLink] = useState(ranije?.link ?? MIRNO);
  // 4. ručni upis
  const [rucnoNaslov, setRucnoNaslov] = useState(ranije?.rucnoNaslov ?? "");
  const [rucnoAutor, setRucnoAutor] = useState(ranije?.rucnoAutor ?? "");
  const [rucno, setRucno] = useState({ saljem: false, poruka: null, greska: false });

  async function izvrsiPretragu(q) {
    setGreskaNase(null);
    if (q.length < 2) return setGreskaNase(T.prekratko);
    setTrazi(true);
    setNase(null);
    setJos({ trazi: false, greska: null });
    setGoogle(MIRNO);
    try {
      setNase({ upit: q, ...(await stranaPretrage(q)) });
    } catch (err) {
      console.error("pretraga baze:", err);
      setGreskaNase(porukaGreske(err));
    }
    setTrazi(false);
  }

  function pretrazi(e) {
    e.preventDefault();
    if (!trazi) izvrsiPretragu(upit.trim());
  }

  async function prikaziJos() {
    const polazno = nase;
    setJos({ trazi: true, greska: null });
    try {
      const strana = await stranaPretrage(polazno.upit, polazno.rezultati.length);
      const vec = new Set(polazno.rezultati.map((k) => k.id));
      // ako je u međuvremenu pokrenuta druga pretraga, ova strana se odbacuje
      setNase((sada) => (sada === polazno ? { ...polazno, rezultati: [...polazno.rezultati, ...strana.rezultati.filter((k) => !vec.has(k.id))], ima: strana.ima } : sada));
      setJos({ trazi: false, greska: null });
    } catch (err) {
      console.error("pretraga baze, sledeća strana:", err);
      setJos({ trazi: false, greska: porukaGreske(err) });
    }
  }

  useEffect(() => {
    zapamti(kljuc, clan.id, { upit, nase, greskaNase, google: bezCekanja(google), adresa, link: bezCekanja(link), rucnoNaslov, rucnoAutor, skrol: skrol.current });
  });

  // Mesto na strani: prati se dok je ekran otvoren i vraća pri povratku (spisak je tada već iscrtan).
  useLayoutEffect(() => {
    if (ranije?.skrol) window.scrollTo({ top: ranije.skrol, left: 0, behavior: "instant" });
    const prati = () => {
      skrol.current = window.scrollY;
      const stanje = priseti(kljuc, clan.id);
      if (stanje) stanje.skrol = window.scrollY;
    };
    window.addEventListener("scroll", prati, { passive: true });
    return () => window.removeEventListener("scroll", prati);
  }, [kljuc, clan.id, ranije]);

  // Pretraga iz adrese (?upit=...) kreće jednom, pri otvaranju strane; vraćen spisak se ne traži ponovo.
  useEffect(() => {
    if (ranije?.nase || polazniUpit.length < 2) return undefined;
    let otkazano = false;
    // odloženo do sledećeg ciklusa: stanje se ne postavlja sinhrono iz efekta
    Promise.resolve().then(() => {
      if (!otkazano) izvrsiPretragu(polazniUpit);
    });
    return () => {
      otkazano = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- samo pri otvaranju strane
  }, []);

  async function pretraziNaGoogle() {
    setGoogle({ ...MIRNO, stanje: "trazi" });
    try {
      setGoogle({ stanje: "gotovo", rezultati: await pretraziGoogle(nase.upit), greska: null });
    } catch (err) {
      setGoogle({ stanje: "greska", rezultati: [], greska: porukaGreske(err) });
    }
  }

  async function procitajLink(e) {
    e.preventDefault();
    if (link.stanje === "trazi" || !adresa.trim()) return;
    setLink({ ...MIRNO, stanje: "trazi" });
    try {
      setLink({ stanje: "gotovo", rezultati: await izLinka(adresa.trim()), greska: null });
    } catch (err) {
      setLink({ stanje: "greska", rezultati: [], greska: porukaGreske(err) });
    }
  }

  async function dodajRucnoNaPolicu(e) {
    e.preventDefault();
    if (rucno.saljem) return;
    if (!rucnoNaslov.trim() || !rucnoAutor.trim()) return setRucno({ saljem: false, poruka: T.rucno.obavezno, greska: true });
    setRucno({ saljem: true, poruka: null, greska: false });
    try {
      await dodajRucno(clan.id, rucnoNaslov, rucnoAutor);
      setRucnoNaslov("");
      setRucnoAutor("");
      setRucno({ saljem: false, poruka: T.polica.dodato, greska: false });
    } catch (err) {
      console.error("ručni upis:", err);
      setRucno({ saljem: false, poruka: T.polica.nijeDodato, greska: true });
    }
  }

  return (
    <>
      <h1 className={`${stil.naslov} pt-2`}>{T.naslov}</h1>
      <p className={stil.uvod}>{T.uvod}</p>

      {/* 1. naša baza */}
      <form onSubmit={pretrazi} className="mt-4 space-y-3" noValidate role="search">
        <label htmlFor="upit" className="sr-only">
          {T.polje}
        </label>
        <div className="flex items-center gap-2.5 rounded-full bg-povrsina px-[18px] shadow-senka ring-2 ring-transparent transition focus-within:ring-bordo/25">
          <svg viewBox="0 0 24 24" className="size-[18px] flex-none fill-none stroke-mastilo-3 stroke-2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            id="upit"
            type="search"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            placeholder={T.polje}
            value={upit}
            onChange={(e) => setUpit(e.target.value)}
            className="polje-pretrage min-w-0 flex-1 border-0 bg-transparent py-3 text-base text-mastilo placeholder:text-mastilo-3"
          />
        </div>
        <button type="submit" disabled={trazi} className={dugme}>
          {trazi ? T.trazi : T.dugme}
        </button>
      </form>
      <Greska poruka={greskaNase} />

      {nase && (
        <Odeljak naslov={T.nase.naslov}>
          {nase.rezultati.length ? <Lista rezultati={nase.rezultati} onDodaj={dodaj} /> : <p className="mt-2 text-base text-mastilo-2">{T.nase.nema}</p>}
          {nase.ima && (
            <button type="button" onClick={prikaziJos} disabled={jos.trazi} className={`${stil.okvirno} mt-3`}>
              {jos.trazi ? T.trazi : T.nase.jos}
            </button>
          )}
          <Greska poruka={jos.greska} />
        </Odeljak>
      )}

      {/* 2. Google Books (izričito, na dugme: broj pretraga na sat je ograničen) */}
      {nase && (
        <Odeljak naslov={T.google.naslov} uvod={T.google.uvod}>
          <button
            type="button"
            onClick={pretraziNaGoogle}
            disabled={google.stanje === "trazi"}
            className={`${dugme} mt-1`}
          >
            {google.stanje === "trazi" ? T.trazi : T.google.dugme}
          </button>
          <Greska poruka={google.greska} />
          {google.stanje === "gotovo" &&
            (google.rezultati.length ? <Lista rezultati={google.rezultati} onDodaj={dodaj} /> : <p className="mt-2 text-base text-mastilo-2">{T.google.nema}</p>)}
        </Odeljak>
      )}

      {/* 3. link */}
      <Odeljak naslov={T.link.naslov} uvod={T.link.uvod}>
        <form onSubmit={procitajLink} className={`${stil.karta} mt-3 space-y-3`} noValidate>
          <label htmlFor="adresa" className="sr-only">
            {T.link.polje}
          </label>
          <input
            id="adresa"
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder={T.link.polje}
            value={adresa}
            onChange={(e) => setAdresa(e.target.value)}
            className={polje}
          />
          <button type="submit" disabled={link.stanje === "trazi" || !adresa.trim()} className={dugme}>
            {link.stanje === "trazi" ? T.trazi : T.link.dugme}
          </button>
        </form>
        <Greska poruka={link.greska} />
        {link.stanje === "gotovo" && <Lista rezultati={link.rezultati} onDodaj={dodaj} />}
      </Odeljak>

      {/* 4. ručni upis: uvek dostupan, nikad ćorsokak */}
      <Odeljak naslov={T.rucno.naslov} uvod={T.rucno.uvod}>
        <form onSubmit={dodajRucnoNaPolicu} className={`${stil.karta} mt-3 space-y-3`} noValidate>
          <div>
            <label htmlFor="rucno-naslov" className="text-sm font-medium text-mastilo-2">
              {T.rucno.naslovPolje}
            </label>
            <input
              id="rucno-naslov"
              type="text"
              autoComplete="off"
              maxLength={300}
              value={rucnoNaslov}
              onChange={(e) => setRucnoNaslov(e.target.value)}
              className={`${polje} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="rucno-autor" className="text-sm font-medium text-mastilo-2">
              {T.rucno.autorPolje}
            </label>
            <input
              id="rucno-autor"
              type="text"
              autoComplete="off"
              maxLength={200}
              value={rucnoAutor}
              onChange={(e) => setRucnoAutor(e.target.value)}
              className={`${polje} mt-1.5`}
            />
          </div>
          <button type="submit" disabled={rucno.saljem} className={dugme}>
            {rucno.saljem ? tekst.opste.sacekajte : T.rucno.dugme}
          </button>
        </form>
        {rucno.poruka && (
          <p role={rucno.greska ? "alert" : "status"} className={`mt-3 text-base font-medium ${rucno.greska ? "text-bordo" : ""}`}>
            {rucno.poruka}
          </p>
        )}
      </Odeljak>
    </>
  );
}
