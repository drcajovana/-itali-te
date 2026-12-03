import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { porukaGreske } from "../lib/api.js";
import { domeniKoriceZaStranicu } from "../lib/korice-od-clana.js";
import { urediPotvrdu } from "../lib/red-knjige.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import Korica from "./Korica.jsx";

const STATUSI = ["zelim", "citam", "procitano"];
const T = tekst.pretraga;

const polje = `${stil.polje} mt-1`;

// Izbor stanja police: tri jasna dugmeta u jednom redu (umesto padajuće liste).
function IzborStanja({ status, onPromena }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-mastilo-2">{T.polica.dodajKao}</p>
      <div role="group" aria-label={T.polica.dodajKao} className="grid grid-cols-3 gap-1 rounded-full bg-pozadina p-1">
        {STATUSI.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => onPromena(s)}
            className="flex min-h-11 items-center justify-center rounded-full px-2 text-[14.5px] font-semibold text-mastilo-2 transition aria-pressed:bg-bordo aria-pressed:text-white"
          >
            {T.polica.kratko[s]}
          </button>
        ))}
      </div>
    </div>
  );
}

// Jedan rezultat: iz naše baze (ima `id`, `u_fondu`) ili spoljni (Google Books,
// link: `autori`, `izvor`).
//  - iz naše baze: dodaje se odmah;
//  - spoljni: prvo se prikazuju izmenljiva polja sa vrednostima iz rezultata, a upis
//    ide tek na dugme „Potvrdi". Trajno se čuva samo ono što član potvrdi (naslov,
//    autor, izdavač, godina, ISBN), nikad opis ni Google-ova korica.
// `onDodaj(knjiga, status)` dodaje knjigu na policu.
export default function RezultatKnjige({ knjiga, onDodaj }) {
  const id = useId();
  const izBaze = Boolean(knjiga.id);
  const autor = izBaze ? knjiga.autor : (knjiga.autori ?? []).join(", ");
  const izdavac = [knjiga.izdavac, knjiga.godina].filter(Boolean).join(", ");

  const [status, setStatus] = useState("zelim");
  const [saljem, setSaljem] = useState(false);
  const [ishod, setIshod] = useState(null); // { poruka, greska }
  const [dodato, setDodato] = useState(false); // knjiga je već na polici: kartica pokazuje to, a dugme postaje „Promeni stanje"
  const [forma, setForma] = useState(null); // otvorena forma za potvrdu: { naslov, autor, izdavac, godina, isbn }
  const [greskaForme, setGreskaForme] = useState(null);
  const [saKoricom, setSaKoricom] = useState(true);
  // korica se nudi samo za link sa sajta sa kog je dozvoljeno preuzimanje, i kad stranica ima sliku
  const nudiKoricu = knjiga.izvor === "link" && Boolean(knjiga.korica) && Boolean(domeniKoriceZaStranicu(knjiga.url));

  async function upisi(zaDodavanje) {
    setSaljem(true);
    setIshod(null);
    try {
      const r = await onDodaj(zaDodavanje, status);
      setForma(null);
      setDodato(true);
      setIshod({ poruka: r?.koricaObecanje ? T.polica.dodatoKoricaUToku : r?.korica === "postoji" ? T.polica.dodatoKoricaPostoji : T.polica.dodato });
      setSaljem(false);
      // polica je upisana; ishod korice stiže naknadno i ne blokira dugme
      if (r?.koricaObecanje) {
        const k = await r.koricaObecanje;
        setIshod({
          poruka: k.korica === "nije" ? (T.polica.dodatoBezKoricePoKodu[k.koricaGreska] ?? T.polica.dodatoBezKorice) : T.polica.dodato,
        });
      }
      return;
    } catch (e) {
      console.error("dodavanje na policu:", e);
      setIshod({ poruka: e?.kod ? porukaGreske(e) : T.polica.nijeDodato, greska: true });
    }
    setSaljem(false);
  }

  function klikDodaj() {
    if (saljem) return;
    setIshod(null);
    if (izBaze) return upisi(knjiga);
    // spoljni rezultat: najpre prikaži polja za proveru
    setGreskaForme(null);
    setForma({
      naslov: knjiga.naslov ?? "",
      autor,
      izdavac: knjiga.izdavac ?? "",
      godina: knjiga.godina ? String(knjiga.godina) : "",
      isbn: knjiga.isbn ?? "",
    });
  }

  function potvrdi(e) {
    e.preventDefault();
    if (saljem) return;
    const r = urediPotvrdu(forma);
    if (!r.ok) {
      const kljuc = r.razlog === "predugo" ? "predugo" : `${r.polje}_${r.razlog}`;
      return setGreskaForme(T.potvrda.greske[kljuc] ?? T.potvrda.greske.predugo);
    }
    setGreskaForme(null);
    // Šalje se samo potvrđeno (red-knjige.js): u red knjige nikad opis ni korica. Koricu posle upisa preuzima server, sa te stranice.
    return upisi({ podaci: r.podaci, koricaSa: nudiKoricu && saKoricom ? knjiga.url : null });
  }

  const promeni = (ime) => (e) => setForma((f) => ({ ...f, [ime]: e.target.value }));

  const izGoogle = knjiga.izvor === "google_books";

  return (
    <li className={stil.karta}>
      <div className="flex gap-3">
      <Korica knjiga={knjiga} autor={autor} google={izGoogle ? { url: knjiga.url } : null} />
      <div className="min-w-0 flex-1">
        <h3 className="font-naslov text-[17px] font-bold leading-tight tracking-[-0.025em]">{knjiga.naslov}</h3>
        <p className="mt-0.5 text-[13.5px] text-mastilo-2">{autor || T.knjiga.bezAutora}</p>
        {izdavac && <p className="text-xs text-mastilo-2 first-letter:uppercase">{izdavac}</p>}

        {izBaze && (
          <div className="mt-2">
            <Link to={`/knjiga/${knjiga.id}`} className={stil.malo}>
              {T.knjiga.detalji}
              <svg viewBox="0 0 24 24" className="size-4 flex-none fill-none stroke-current stroke-[2.4]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9.5 6l6 6-6 6" />
              </svg>
            </Link>
          </div>
        )}
        {!izBaze && (
          <p className="mt-2 text-xs text-mastilo-2">
            <span className={izGoogle ? stil.izvorSpolja : stil.izvor}>{izGoogle ? T.knjiga.googleBooks : T.knjiga.saLinka}</span>
            {" "}
            {T.knjiga.sa}: {izGoogle ? T.knjiga.googleBooks : T.knjiga.saLinka}
            {knjiga.url && (
              <>
                {" · "}
                <a href={knjiga.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-bordo underline">
                  {izGoogle ? T.knjiga.pogledaj : new URL(knjiga.url).hostname.replace(/^www\./, "")}
                </a>
              </>
            )}
          </p>
        )}

      </div>
      </div>

      <div className="mt-4">
        {!forma && (
          <div className="space-y-3">
            {dodato && ishod && !ishod.greska && (
              <p role="status" className="flex items-center gap-2 rounded-srednji bg-bordo-svetla px-3 py-2 text-sm font-semibold text-bordo">
                <svg viewBox="0 0 24 24" className="size-[18px] flex-none fill-none stroke-current stroke-[2.2]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                {ishod.poruka}
              </p>
            )}
            <IzborStanja status={status} onPromena={setStatus} />
            <button type="button" onClick={klikDodaj} disabled={saljem} className={`${dodato ? stil.okvirno : stil.veliko} sm:w-full`}>
              {saljem ? tekst.opste.sacekajte : dodato ? T.polica.promeni : T.polica.dodaj}
            </button>
          </div>
        )}

        {forma && (
          <form onSubmit={potvrdi} className="mt-3 space-y-3 rounded-srednji border border-bordo bg-povrsina p-3" noValidate>
            <h4 className="text-base font-bold">{T.potvrda.naslov}</h4>
            <p className="text-base">{izGoogle ? T.potvrda.uvodGoogle : T.potvrda.uvodLink}</p>
            {[
              ["naslov", 300],
              ["autor", 200],
              ["izdavac", 150],
              ["godina", 4],
              ["isbn", 20],
            ].map(([ime, najvise]) => (
              <div key={ime}>
                <label htmlFor={`${id}-${ime}`} className="text-sm font-medium text-mastilo-2">
                  {T.potvrda.polja[ime]}
                </label>
                <input
                  id={`${id}-${ime}`}
                  type="text"
                  inputMode={ime === "godina" ? "numeric" : undefined}
                  autoComplete="off"
                  maxLength={najvise}
                  value={forma[ime]}
                  onChange={promeni(ime)}
                  className={polje}
                />
              </div>
            ))}
            {nudiKoricu && (
              <label className="flex min-h-11 items-center gap-3 text-base font-medium">
                <input type="checkbox" checked={saKoricom} onChange={(e) => setSaKoricom(e.target.checked)} className="size-5 accent-bordo" />
                {T.potvrda.koricaKvacica}
              </label>
            )}
            <IzborStanja status={status} onPromena={setStatus} />
            {greskaForme && (
              <p role="alert" className="text-base font-medium text-bordo">
                {greskaForme}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={saljem} className={stil.veliko}>
                {saljem ? tekst.opste.sacekajte : T.potvrda.potvrdi}
              </button>
              <button
                type="button"
                disabled={saljem}
                onClick={() => setForma(null)}
                className={stil.tiho}
              >
                {T.potvrda.odustani}
              </button>
            </div>
          </form>
        )}

        {ishod && (ishod.greska || !dodato) && (
          <p role={ishod.greska ? "alert" : "status"} className={`mt-2 text-base font-medium ${ishod.greska ? "text-bordo" : ""}`}>
            {ishod.poruka}
          </p>
        )}
      </div>
    </li>
  );
}
