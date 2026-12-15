import { useEffect, useState } from "react";
import Dijalog from "./Dijalog.jsx";
import SkenerTeksta from "./SkenerTeksta.jsx";
import Sklopivo from "./Sklopivo.jsx";
import { useAuth } from "../lib/auth-context.js";
import { formaBeleske, greskaBeleske, NAJDUZA_BELESKA, poredjaneBeleske, uredjenaBeleska, VRSTE } from "../lib/beleske-logika.js";
import { dodajBelesku, izmeniBelesku, obrisiBelesku, ucitajBeleske } from "../lib/beleske.js";
import { ubaciProcitano } from "../lib/ocr-logika.js";
import { podrzanOcr } from "../lib/ocr.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.beleske;

const IKONA_FOTOAPARAT = <path d="M4 8h3l1.5-2h7L17 8h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" />;
const IKONA_OLOVKA = <path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16zM13.5 6.5l4 4" />;

// Obrazac za novu ili postojeću belešku: vrsta (beleška / citat), tekst i strana (neobavezna).
function Obrazac({ forma, setForma, zauzet, greska, onSacuvaj, onOdustani, onSkeniraj, idPrefiks }) {
  return (
    <form onSubmit={onSacuvaj} className="space-y-4" noValidate>
      <fieldset>
        <legend className="text-sm font-medium text-mastilo-2">{T.vrsta}</legend>
        <div role="group" aria-label={T.vrsta} className="mt-2 flex flex-wrap gap-2">
          {VRSTE.map((v) => (
            <button key={v} type="button" aria-pressed={forma.vrsta === v} onClick={() => setForma((f) => ({ ...f, vrsta: v }))} className={stil.cip}>
              {T.vrste[v]}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${idPrefiks}-tekst`} className="text-sm font-medium text-mastilo-2">
          {forma.vrsta === "citat" ? T.tekstCitat : T.tekstBeleska}
        </label>
        <textarea
          id={`${idPrefiks}-tekst`}
          rows={5}
          maxLength={NAJDUZA_BELESKA}
          value={forma.tekst}
          onChange={(e) => setForma((f) => ({ ...f, tekst: e.target.value }))}
          className={`${stil.polje} mt-1.5 min-h-24`}
        />
        {onSkeniraj && (
          <button type="button" disabled={zauzet} onClick={onSkeniraj} className={`${stil.malo} mt-2 disabled:opacity-60`}>
            <svg viewBox="0 0 24 24" className="size-4 flex-none fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {IKONA_FOTOAPARAT}
            </svg>
            {T.skener.dugme}
          </button>
        )}
      </div>

      <div>
        <label htmlFor={`${idPrefiks}-strana`} className="text-sm font-medium text-mastilo-2">
          {T.strana}
        </label>
        <input
          id={`${idPrefiks}-strana`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={5}
          value={forma.strana}
          onChange={(e) => setForma((f) => ({ ...f, strana: e.target.value }))}
          className={`${stil.polje} mt-1.5 w-32`}
        />
      </div>

      {greska && (
        <p role="alert" className="text-sm font-medium text-bordo">
          {greska}
        </p>
      )}

      <div className="flex flex-wrap gap-2 sm:justify-center">
        <button type="submit" disabled={zauzet} className={stil.veliko}>
          {zauzet ? T.cuvam : T.sacuvaj}
        </button>
        {onOdustani && (
          <button type="button" disabled={zauzet} onClick={onOdustani} className={stil.tiho}>
            {T.odustani}
          </button>
        )}
      </div>
    </form>
  );
}

// „Моје белешке" na stranici knjige: privatne beleške i citati člana uz ovu knjigu. Vidi ih samo on (RLS, migracija 0036);
// bibliotekari ih ne vide. Nova se dodaje iz sklopive forme, postojeća se menja ili briše (uz potvrdu).
export default function Beleske({ knjigaId }) {
  const { clan } = useAuth();
  const [stanje, setStanje] = useState({ ucitava: true, lista: [], greska: false });
  const [otvoreno, setOtvoreno] = useState(false);
  const [nova, setNova] = useState(formaBeleske(null));
  const [uredjujeId, setUredjujeId] = useState(null);
  const [izmena, setIzmena] = useState(formaBeleske(null));
  const [potvrdaId, setPotvrdaId] = useState(null);
  const [zauzet, setZauzet] = useState(false);
  const [greska, setGreska] = useState(null); // { gde: "nova" | id, tekst }
  const [poruka, setPoruka] = useState(null);
  const [skeniranje, setSkeniranje] = useState(null); // null | "nova" | id beleške koja se menja
  const moze = podrzanOcr();

  useEffect(() => {
    let otkazano = false;
    ucitajBeleske(clan.id, knjigaId)
      .then((lista) => !otkazano && setStanje({ ucitava: false, lista, greska: false }))
      .catch((e) => {
        console.error("beleške:", e);
        if (!otkazano) setStanje({ ucitava: false, lista: [], greska: true });
      });
    return () => {
      otkazano = true;
    };
  }, [clan.id, knjigaId]);

  const poruciGresku = (gde, kljuc) => setGreska({ gde, tekst: T.greske[kljuc] ?? T.greske.opste });

  async function dodaj(e) {
    e.preventDefault();
    if (zauzet) return;
    const r = uredjenaBeleska(nova);
    if (r.greska) return poruciGresku("nova", r.greska);
    setZauzet(true);
    setGreska(null);
    setPoruka(null);
    try {
      const b = await dodajBelesku(clan.id, knjigaId, r.vrednost);
      setStanje((s) => ({ ...s, lista: [b, ...s.lista] }));
      setNova(formaBeleske(null));
      setOtvoreno(false);
      setPoruka(T.sacuvano);
    } catch (err) {
      console.error("dodavanje beleške:", err);
      poruciGresku("nova", greskaBeleske(err));
    }
    setZauzet(false);
  }

  async function sacuvajIzmenu(e, id) {
    e.preventDefault();
    if (zauzet) return;
    const r = uredjenaBeleska(izmena);
    if (r.greska) return poruciGresku(id, r.greska);
    setZauzet(true);
    setGreska(null);
    setPoruka(null);
    try {
      const b = await izmeniBelesku(id, r.vrednost);
      setStanje((s) => ({ ...s, lista: s.lista.map((x) => (x.id === id ? b : x)) }));
      setUredjujeId(null);
      setPoruka(T.sacuvano);
    } catch (err) {
      console.error("izmena beleške:", err);
      poruciGresku(id, greskaBeleske(err));
    }
    setZauzet(false);
  }

  async function obrisi(id) {
    if (zauzet) return;
    setZauzet(true);
    setGreska(null);
    setPoruka(null);
    setPotvrdaId(null);
    try {
      await obrisiBelesku(id);
      setStanje((s) => ({ ...s, lista: s.lista.filter((x) => x.id !== id) }));
      setPoruka(T.obrisano);
    } catch (err) {
      console.error("brisanje beleške:", err);
      poruciGresku(id, "brisanje");
    }
    setZauzet(false);
  }

  // pročitani tekst ide na kraj teksta u obrascu iz kog je skeniranje pokrenuto
  function ubaciSkenirano(procitano) {
    const postavi = skeniranje === "nova" ? setNova : setIzmena;
    const trenutni = skeniranje === "nova" ? nova : izmena;
    const r = ubaciProcitano(trenutni.tekst, procitano, NAJDUZA_BELESKA);
    postavi((f) => ({ ...f, tekst: r.tekst }));
    setSkeniranje(null);
    setPoruka(r.skraceno ? T.skener.skraceno : null);
  }

  const lista = poredjaneBeleske(stanje.lista);

  return (
    <section className="mt-7" aria-labelledby="moje-beleske">
      <h2 id="moje-beleske" className="font-naslov text-[15px] font-bold tracking-tight">
        {T.naslov}
      </h2>
      <p className="mb-3 mt-1 text-sm text-mastilo-2">{T.privatno}</p>

      {stanje.ucitava && <p className="text-base text-mastilo-2">{tekst.opste.ucitava}</p>}
      {stanje.greska && (
        <p role="alert" className="text-base font-medium text-bordo">
          {T.greskaUcitavanja}
        </p>
      )}

      {!stanje.ucitava && !stanje.greska && (
        <>
          <Sklopivo naslov={T.dodaj} ikona={IKONA_OLOVKA} otvoreno={otvoreno} naPrebaci={() => setOtvoreno((o) => !o)}>
            <Obrazac
              forma={nova}
              setForma={setNova}
              zauzet={zauzet}
              greska={greska?.gde === "nova" ? greska.tekst : null}
              onSacuvaj={dodaj}
              onSkeniraj={moze ? () => setSkeniranje("nova") : null}
              idPrefiks="beleska-nova"
            />
          </Sklopivo>

          {lista.length === 0 && <p className="mt-3 text-sm text-mastilo-2">{T.nema}</p>}

          {lista.length > 0 && (
            <ul className="mt-3 space-y-3">
              {lista.map((b) =>
                uredjujeId === b.id ? (
                  <li key={b.id} className={stil.karta}>
                    <Obrazac
                      forma={izmena}
                      setForma={setIzmena}
                      zauzet={zauzet}
                      greska={greska?.gde === b.id ? greska.tekst : null}
                      onSacuvaj={(e) => sacuvajIzmenu(e, b.id)}
                      onOdustani={() => {
                        setUredjujeId(null);
                        setGreska(null);
                      }}
                      onSkeniraj={moze ? () => setSkeniranje(b.id) : null}
                      idPrefiks={`beleska-${b.id}`}
                    />
                  </li>
                ) : (
                  <li key={b.id} className={`${stil.karta} space-y-3`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={b.vrsta === "citat" ? stil.izvorSpolja : stil.izvorFond}>{T.vrste[b.vrsta]}</span>
                      {b.strana != null && <span className="text-xs text-mastilo-2">{T.stranaOznaka.replace("{strana}", String(b.strana))}</span>}
                    </div>
                    <p className={`whitespace-pre-line break-words border-l-2 pl-3 text-sm leading-[1.55] ${b.vrsta === "citat" ? "border-zlato italic" : "border-bordo-svetla"}`}>{b.tekst}</p>
                    {greska?.gde === b.id && (
                      <p role="alert" className="text-sm font-medium text-bordo">
                        {greska.tekst}
                      </p>
                    )}
                    {potvrdaId !== b.id ? (
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          disabled={zauzet}
                          onClick={() => {
                            setIzmena(formaBeleske(b));
                            setUredjujeId(b.id);
                            setGreska(null);
                            setPoruka(null);
                          }}
                          className={`${stil.malo} disabled:opacity-60`}
                        >
                          <svg viewBox="0 0 24 24" className="size-4 flex-none fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            {IKONA_OLOVKA}
                          </svg>
                          {T.izmeni}
                        </button>
                        <button type="button" disabled={zauzet} onClick={() => setPotvrdaId(b.id)} className={stil.veza}>
                          {T.obrisi}
                        </button>
                      </div>
                    ) : (
                      <div role="group" aria-label={T.obrisiPitanje} className="space-y-3 rounded-srednji bg-pozadina p-3 text-center">
                        <p className="text-sm font-medium">{T.obrisiPitanje}</p>
                        <div className="grid grid-cols-2 gap-2">
                          <button type="button" disabled={zauzet} onClick={() => setPotvrdaId(null)} className={`${stil.okvirno} sm:w-full`}>
                            {T.obrisiNe}
                          </button>
                          <button type="button" disabled={zauzet} onClick={() => obrisi(b.id)} className={`${stil.veliko} sm:w-full`}>
                            {T.obrisiDa}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              )}
            </ul>
          )}
        </>
      )}

      {skeniranje && (
        <Dijalog naslov={T.skener.naslov} onZatvori={() => setSkeniranje(null)}>
          <SkenerTeksta onTekst={ubaciSkenirano} onZatvori={() => setSkeniranje(null)} />
        </Dijalog>
      )}

      {poruka && (
        <p role="status" className="mt-3 text-sm font-medium">
          {poruka}
        </p>
      )}
    </section>
  );
}
