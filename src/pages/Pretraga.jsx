import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import Dijalog from "../components/Dijalog.jsx";
import RezultatKnjige from "../components/RezultatKnjige.jsx";
import SkenerKoda from "../components/SkenerKoda.jsx";
import Sklopivo from "../components/Sklopivo.jsx";
import SlicneKnjige from "../components/SlicneKnjige.jsx";
import { porukaGreske } from "../lib/api.js";
import { useAuth } from "../lib/auth-context.js";
import { dodajNaPolicu, dodajPotvrdjenu, dodajRucno, izLinka, pretraziGoogle, slicneZaRucno, stranaPretrage } from "../lib/knjige.js";
import { priseti, zapamti } from "../lib/pretraga-pamcenje.js";
import { podrzanSkener } from "../lib/skener.js";
import { rezultatiZaIsbn } from "../lib/skener-logika.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.pretraga;

const polje = stil.polje;
const dugme = stil.veliko;
const ZATVORENO = { google: false, link: false, rucno: false };
const IKONE = {
  google: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.4 3.4 5.3 3.4 8.5s-1 6.1-3.4 8.5c-2.4-2.4-3.4-5.3-3.4-8.5s1-6.1 3.4-8.5z" />
    </>
  ),
  link: <path d="M10 14a4 4 0 005.7 0l3-3A4 4 0 0013 5.3l-1 1M14 10a4 4 0 00-5.7 0l-3 3A4 4 0 0011 18.7l1-1" />,
  rucno: <path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16zM13.5 6.5l4 4" />,
};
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

function Odeljak({ naslov, children }) {
  return (
    <section className="mt-2">
      <h2 className={stil.odeljak}>{naslov}</h2>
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

  // skeniranje bar-koda: dugme se pojavljuje tek kad se utvrdi da uređaj to ume
  const [skenerMoze, setSkenerMoze] = useState(false);
  const [skeniram, setSkeniram] = useState(false);
  const skeniranIsbn = useRef(null); // ISBN poslednjeg skeniranja; dok je upit baš on, Google rezultati se sužavaju na tu knjigu
  useEffect(() => {
    let otkazano = false;
    podrzanSkener().then((da) => {
      if (!otkazano) setSkenerMoze(da);
    });
    return () => {
      otkazano = true;
    };
  }, []);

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
  const [slicne, setSlicne] = useState(null); // slične knjige iz baze: dok ih ima, umesto forme stoji pitanje
  // koje su kartice pod „Не налазите књигу?" otvorene
  const [otvoreno, setOtvoreno] = useState(ranije?.otvoreno ?? ZATVORENO);
  const prebaci = (koja) => setOtvoreno((o) => ({ ...o, [koja]: !o[koja] }));

  async function izvrsiPretragu(q) {
    setGreskaNase(null);
    if (q.length < 2) return setGreskaNase(T.prekratko);
    setTrazi(true);
    setNase(null);
    setJos({ trazi: false, greska: null });
    setGoogle(MIRNO);
    setOtvoreno((o) => ({ ...o, google: false }));
    let strana = null;
    try {
      strana = await stranaPretrage(q);
      setNase({ upit: q, ...strana });
    } catch (err) {
      console.error("pretraga baze:", err);
      setGreskaNase(porukaGreske(err));
    }
    setTrazi(false);
    return strana;
  }

  // Pročitan ISBN ide u polje i pretraga kreće odmah, kao da je upisan rukom. Ako te knjige nema u našoj bazi, odmah se traži na
  // internetu (član je tražio baš nju), pa je može dodati na policu; ako nje nema ni tamo, nudi se ručni upis.
  async function naSkeniranoIsbn(isbn) {
    setSkeniram(false);
    setUpit(isbn);
    skeniranIsbn.current = isbn;
    if (trazi) return;
    const strana = await izvrsiPretragu(isbn);
    if (strana && strana.rezultati.length === 0) {
      setOtvoreno((o) => ({ ...o, google: true }));
      pretraziNaGoogle(isbn);
    }
  }

  function pretrazi(e) {
    e.preventDefault();
    skeniranIsbn.current = null;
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
    zapamti(kljuc, clan.id, { upit, nase, greskaNase, google: bezCekanja(google), adresa, link: bezCekanja(link), rucnoNaslov, rucnoAutor, otvoreno, skrol: skrol.current });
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

  async function pretraziNaGoogle(q = nase.upit) {
    setGoogle({ ...MIRNO, stanje: "trazi" });
    try {
      const sve = await pretraziGoogle(q);
      if (skeniranIsbn.current === q) {
        // skenirano: samo knjiga sa tog bar-koda; ako je nema, ostaje ručni upis
        const rezultati = rezultatiZaIsbn(sve, q);
        if (!rezultati.length) setOtvoreno((o) => ({ ...o, rucno: true }));
        setGoogle({ stanje: "gotovo", rezultati, greska: null, poruka: rezultati.length ? null : T.skener.nemaNaInternetu });
      } else {
        setGoogle({ stanje: "gotovo", rezultati: sve, greska: null });
      }
    } catch (err) {
      setGoogle({ stanje: "greska", rezultati: [], greska: porukaGreske(err) });
    }
  }

  // Google se pita tek kad član otvori karticu (broj pretraga na sat je ograničen), i ne ponovo ako već ima odgovor.
  function prebaciGoogle() {
    if (!otvoreno.google && (google.stanje === "mirno" || google.stanje === "greska")) pretraziNaGoogle();
    prebaci("google");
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
    const nadjene = await slicneZaRucno(rucnoNaslov, rucnoAutor);
    if (nadjene.length) {
      setSlicne(nadjene);
      return setRucno({ saljem: false, poruka: null, greska: false });
    }
    return zavrsiRucno(() => dodajRucno(clan.id, rucnoNaslov, rucnoAutor));
  }

  // `upis` je ili nov zapis (dodajRucno) ili knjiga koju je član prepoznao među sličnima (dodajPotvrdjenu)
  async function zavrsiRucno(upis) {
    setRucno({ saljem: true, poruka: null, greska: false });
    try {
      const r = await upis();
      setSlicne(null);
      setRucnoNaslov("");
      setRucnoAutor("");
      setRucno({ saljem: false, poruka: r?.vec ? T.slicne.vecNaPolici : T.polica.dodato, greska: false });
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
        {skenerMoze && (
          <button type="button" onClick={() => setSkeniram(true)} className={stil.okvirno}>
            {T.skener.dugme}
          </button>
        )}
      </form>
      {skeniram && (
        <Dijalog naslov={T.skener.naslov} onZatvori={() => setSkeniram(false)}>
          <SkenerKoda onIsbn={naSkeniranoIsbn} onZatvori={() => setSkeniram(false)} />
        </Dijalog>
      )}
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

      {/* internet, link i ručni upis: sklopljeni dok ih član ne otvori; link i ručni upis su tu i pre pretrage (nikad ćorsokak) */}
      <section className="mt-2" aria-labelledby="nemate-knjigu">
        <h2 id="nemate-knjigu" className={stil.odeljak}>
          {T.nemate}
        </h2>
        <div className="space-y-3">
          {/* 2. Google Books (tek posle pretrage naše baze: koristi isti upit) */}
          {nase && (
            <>
              <Sklopivo nivo="h3" naslov={T.google.red} ikona={IKONE.google} otvoreno={otvoreno.google} naPrebaci={prebaciGoogle}>
                <p className="text-sm text-mastilo-2">{T.google.naslov}</p>
                {google.stanje === "trazi" && (
                  <p role="status" className="mt-2 text-base">
                    {T.trazi}
                  </p>
                )}
                <Greska poruka={google.greska} />
                {(google.stanje === "mirno" || google.stanje === "greska") && (
                  <button type="button" onClick={() => pretraziNaGoogle()} className={`${dugme} mt-3`}>
                    {T.google.dugme}
                  </button>
                )}
                {google.stanje === "gotovo" && google.rezultati.length === 0 && <p className="mt-2 text-base text-mastilo-2">{google.poruka ?? T.google.nema}</p>}
              </Sklopivo>
              {otvoreno.google && google.stanje === "gotovo" && google.rezultati.length > 0 && <Lista rezultati={google.rezultati} onDodaj={dodaj} />}
            </>
          )}

          {/* 3. link */}
          <Sklopivo nivo="h3" naslov={T.link.naslov} ikona={IKONE.link} otvoreno={otvoreno.link} naPrebaci={() => prebaci("link")}>
            <form onSubmit={procitajLink} className="space-y-3" noValidate>
              <label htmlFor="adresa" className="block text-sm text-mastilo-2">
                {T.link.uvod}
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
          </Sklopivo>
          {otvoreno.link && link.stanje === "gotovo" && <Lista rezultati={link.rezultati} onDodaj={dodaj} />}

          {/* 4. ručni upis */}
          <Sklopivo nivo="h3" naslov={T.rucno.naslov} ikona={IKONE.rucno} otvoreno={otvoreno.rucno} naPrebaci={() => prebaci("rucno")}>
            {slicne ? (
              <SlicneKnjige
                knjige={slicne}
                saljem={rucno.saljem}
                onIzbor={(k) => zavrsiRucno(() => dodajPotvrdjenu(clan.id, k.id))}
                onNijedna={() => zavrsiRucno(() => dodajRucno(clan.id, rucnoNaslov, rucnoAutor))}
                onNazad={() => {
                  setSlicne(null);
                  setRucno({ saljem: false, poruka: null, greska: false });
                }}
              />
            ) : (
              <form onSubmit={dodajRucnoNaPolicu} className="space-y-3" noValidate>
                <p className="text-sm text-mastilo-2">{T.rucno.uvod}</p>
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
                  {rucno.saljem ? T.rucno.proveravam : T.rucno.dugme}
                </button>
              </form>
            )}
            {rucno.poruka && (
              <p role={rucno.greska ? "alert" : "status"} className={`mt-3 text-base font-medium ${rucno.greska ? "text-bordo" : ""}`}>
                {rucno.poruka}
              </p>
            )}
          </Sklopivo>
        </div>
      </section>
    </>
  );
}
