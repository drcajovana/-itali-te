import { useEffect, useState } from "react";
import Avatar from "./Avatar.jsx";
import PrijaviStavku from "./PrijaviStavku.jsx";
import Sklopivo from "./Sklopivo.jsx";
import { useAuth } from "../lib/auth-context.js";
import { formaUtiska, NAJDUZI_UTISAK, VIDLJIVOSTI } from "../lib/polica-logika.js";
import { obrisiUtisak, sacuvajUtisak, ucitajMojUtisak, ucitajTudjeUtiske } from "../lib/polica.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.utisak;
const OCENE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const naslovOdeljka = "mb-3 font-naslov text-[15px] font-bold tracking-tight";

const opisOcene = (n) => T.ocenaOpis.replace("{ocena}", String(n)).replace("{opis}", T.ocene[n]);

// Tuđ utisak: tekst sa spojlerom je zamagljen dok se ne dodirne (i skriven od čitača ekrana dok je zamagljen).
function TudjiUtisak({ u }) {
  const [otkriven, setOtkriven] = useState(false);
  const zamagljen = u.spojler && Boolean(u.tekst) && !otkriven;
  return (
    <li className={stil.karta}>
      <div className="flex items-center gap-3">
        <Avatar id={u.clan_id} nadimak={u.autor ?? ""} velicina="sitna" />
        <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold tracking-tight">{u.autor || T.tudji.autorBezImena}</span>
        {u.ocena != null && (
          <span className="flex-none rounded-full bg-bordo-svetla px-3 py-1 text-[13px] font-bold tabular-nums text-bordo" title={opisOcene(u.ocena)}>
            <span aria-hidden="true">{T.ocenaKratko.replace("{ocena}", String(u.ocena))}</span>
            <span className="sr-only">{opisOcene(u.ocena)}</span>
          </span>
        )}
      </div>
      {(u.skriven || u.vidljivost !== "javno") && (
        <p className="mt-1 text-xs text-mastilo-2">
          {[u.skriven ? T.tudji.sakriven : null, u.vidljivost !== "javno" ? T.vidljivosti[u.vidljivost] : null].filter(Boolean).join(" · ")}
        </p>
      )}
      {u.tekst && (
        // tekst i dugme dele isto polje mreže: kratak tekst se raširi koliko i dugme, pa dugme ne prekriva ono ispod
        <div className="mt-3 grid border-l-2 border-bordo-svetla pl-3">
          <p aria-hidden={zamagljen} className={`col-start-1 row-start-1 min-w-0 whitespace-pre-line break-words text-sm leading-[1.55] ${zamagljen ? "select-none blur-md" : ""}`}>
            {u.tekst}
          </p>
          {zamagljen && (
            <button type="button" onClick={() => setOtkriven(true)} className="relative col-start-1 row-start-1 flex min-h-11 items-center justify-center rounded-mali text-center text-sm font-semibold text-bordo">
              <span className="flex w-full items-center justify-center gap-2 rounded-srednji bg-pozadina px-3 py-2">
                <svg viewBox="0 0 24 24" className="size-5 flex-none fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 4l16 16M10 6.2A9.7 9.7 0 0112 6c5.5 0 9 6 9 6a15 15 0 01-2.6 3.2M6.3 7.8C4.2 9.4 3 12 3 12s3.5 6 9 6c1.3 0 2.5-.3 3.5-.8M10 10a2.8 2.8 0 004 4" />
                </svg>
                {T.tudji.spojler}
              </span>
            </button>
          )}
        </div>
      )}
      {u.spojler && u.tekst && otkriven && (
        <button type="button" onClick={() => setOtkriven(false)} className={`${stil.malo} mt-2`}>
          {T.tudji.sakrijSpojler}
        </button>
      )}
      <div className="mt-1">
        <PrijaviStavku tip="utisak" stavkaId={u.id} />
      </div>
    </li>
  );
}

// Moj utisak (ocena 1–10, tekst, vidljivost, spojler; izmena i brisanje) i utisci drugih čitalaca.
// Tuđe utiske pokazuje samo ono što RLS dozvoli; ovde se ne filtrira po vidljivosti.
// `naPromenjeno`: javlja stranici da osveži prosečnu ocenu. Dok član nema utisak, forma je sklopljena („Напишите утисак").
// `children` stoji između mog utiska i tuđih (preporuka).
export default function Utisci({ knjigaId, naPromenjeno, children }) {
  const { clan } = useAuth();
  const [moj, setMoj] = useState(undefined); // undefined: učitava se; null: nema
  const [tudji, setTudji] = useState({ ucitava: true, lista: [], greska: false });
  const [forma, setForma] = useState(formaUtiska(null));
  const [uredjuje, setUredjuje] = useState(false);
  const [otvoreno, setOtvoreno] = useState(false); // sklopiva forma za nov utisak
  const [potvrda, setPotvrda] = useState(false);
  const [zauzet, setZauzet] = useState(false);
  const [poruka, setPoruka] = useState(null);

  useEffect(() => {
    let otkazano = false;
    ucitajMojUtisak(clan.id, knjigaId)
      .then((u) => {
        if (otkazano) return;
        setMoj(u);
        setForma(formaUtiska(u));
      })
      .catch((e) => {
        console.error("moj utisak:", e);
        if (!otkazano) setMoj(null);
      });
    ucitajTudjeUtiske(clan.id, knjigaId)
      .then((lista) => !otkazano && setTudji({ ucitava: false, lista, greska: false }))
      .catch((e) => {
        console.error("tuđi utisci:", e);
        if (!otkazano) setTudji({ ucitava: false, lista: [], greska: true });
      });
    return () => {
      otkazano = true;
    };
  }, [clan.id, knjigaId]);

  async function sacuvaj(e) {
    e.preventDefault();
    if (zauzet) return;
    setZauzet(true);
    setPoruka(null);
    try {
      const u = await sacuvajUtisak(clan.id, knjigaId, forma, moj?.id ?? null);
      setMoj(u);
      setForma(formaUtiska(u));
      setUredjuje(false);
      setOtvoreno(false);
      setPoruka({ tekst: T.sacuvano });
      naPromenjeno?.();
    } catch (err) {
      console.error("čuvanje utiska:", err);
      setPoruka({ tekst: T.greske[err?.kod] ?? T.greske.opste, greska: true });
    }
    setZauzet(false);
  }

  async function obrisi() {
    if (zauzet) return;
    setZauzet(true);
    setPoruka(null);
    setPotvrda(false);
    try {
      await obrisiUtisak(moj.id);
      setMoj(null);
      setForma(formaUtiska(null));
      setUredjuje(false);
      setPoruka({ tekst: T.obrisano });
      naPromenjeno?.();
    } catch (err) {
      console.error("brisanje utiska:", err);
      setPoruka({ tekst: T.greske[err?.kod] ?? T.greske.utisak_nije_obrisan, greska: true });
    }
    setZauzet(false);
  }

  const ocena = forma.ocena === "" ? null : Number(forma.ocena);

  const obrazac = (klase) => (
    <form onSubmit={sacuvaj} className={klase} noValidate>
      {moj === null && <p className="text-sm text-mastilo-2">{T.nemaMog}</p>}

      {/* skala ocene 1–10 (prototip: .skala); u dva reda po pet da svako dugme bude najmanje 44 px */}
      <fieldset>
        <legend className="text-sm font-medium text-mastilo-2">{T.ocena}</legend>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {OCENE.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={ocena === n}
              aria-label={opisOcene(n)}
              onClick={() => setForma((f) => ({ ...f, ocena: f.ocena === n ? "" : n }))}
              className="flex min-h-12 items-center justify-center rounded-mali bg-pozadina text-[15px] font-semibold text-mastilo-2 transition hover:bg-bordo-svetla hover:text-bordo aria-pressed:scale-[1.06] aria-pressed:bg-bordo aria-pressed:text-white"
            >
              {n}
            </button>
          ))}
        </div>
        <p className="mt-3 min-h-5 text-[13px] text-mastilo-2" aria-live="polite">
          {ocena ? opisOcene(ocena) : T.bezOcene}
        </p>
      </fieldset>

      <div>
        <label htmlFor="utisak-tekst" className="text-sm font-medium text-mastilo-2">
          {T.tekst}
        </label>
        <textarea
          id="utisak-tekst"
          rows={5}
          maxLength={NAJDUZI_UTISAK}
          value={forma.tekst}
          onChange={(e) => setForma((f) => ({ ...f, tekst: e.target.value }))}
          className={`${stil.polje} mt-1.5 min-h-24`}
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-mastilo-2">{T.vidljivost}</legend>
        <div role="group" aria-label={T.vidljivost} className="mt-2 flex flex-wrap gap-2">
          {VIDLJIVOSTI.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={forma.vidljivost === v}
              onClick={() => setForma((f) => ({ ...f, vidljivost: v }))}
              className={stil.cip}
            >
              {T.vidljivosti[v]}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-mastilo-2">
        <input type="checkbox" checked={forma.spojler} onChange={(e) => setForma((f) => ({ ...f, spojler: e.target.checked }))} className="size-[18px] accent-bordo" />
        {T.spojler}
      </label>

      <div className="flex flex-wrap gap-2 sm:justify-center">
        <button type="submit" disabled={zauzet} className={stil.veliko}>
          {zauzet ? T.cuvam : T.sacuvaj}
        </button>
        {uredjuje && (
          <button
            type="button"
            disabled={zauzet}
            onClick={() => {
              setUredjuje(false);
              setForma(formaUtiska(moj));
              setPoruka(null);
            }}
            className={stil.tiho}
          >
            {T.odustani}
          </button>
        )}
      </div>
    </form>
  );

  return (
    <>
      <section className="mt-7" aria-label={T.naslov}>
        {moj !== null && <h2 className={naslovOdeljka}>{T.naslov}</h2>}

        {moj === undefined && <p className="text-base text-mastilo-2">{tekst.opste.ucitava}</p>}

        {moj && !uredjuje && (
          <div className={`${stil.karta} space-y-3`}>
            <p className="font-naslov text-[17px] font-bold tracking-[-0.03em] text-bordo">{moj.ocena != null ? opisOcene(moj.ocena) : T.bezOcene}</p>
            <p className="text-xs text-mastilo-2">
              {T.vidljivosti[moj.vidljivost]}
              {moj.spojler ? ` · ${T.spojler}` : ""}
            </p>
            {moj.skriven && <p className="text-sm font-medium text-bordo">{T.sakrivenMoj}</p>}
            {moj.uneo_bibliotekar_id && <p className="rounded-srednji bg-pozadina px-3 py-2 text-sm text-mastilo-2">{T.zapisanNaPultu}</p>}
            {moj.tekst && <p className="whitespace-pre-line border-l-2 border-bordo-svetla pl-3 text-sm leading-[1.55]">{moj.tekst}</p>}
            {!potvrda ? (
              <div className="flex items-center justify-between gap-3">
                <button type="button" disabled={zauzet} onClick={() => setUredjuje(true)} className={`${stil.malo} disabled:opacity-60`}>
                  <svg viewBox="0 0 24 24" className="size-4 flex-none fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16zM13.5 6.5l4 4" />
                  </svg>
                  {T.izmeni}
                </button>
                <button type="button" disabled={zauzet} onClick={() => setPotvrda(true)} className={stil.veza}>
                  {T.obrisi}
                </button>
              </div>
            ) : (
              <div role="group" aria-label={T.obrisiPitanje} className="space-y-3 rounded-srednji bg-pozadina p-3 text-center">
                <p className="text-sm font-medium">{T.obrisiPitanje}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={zauzet} onClick={() => setPotvrda(false)} className={`${stil.okvirno} sm:w-full`}>
                    {T.obrisiNe}
                  </button>
                  <button type="button" disabled={zauzet} onClick={obrisi} className={`${stil.veliko} sm:w-full`}>
                    {T.obrisiDa}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {moj === null && (
          <Sklopivo naslov={T.napisi} ikona={<path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16zM13.5 6.5l4 4" />} otvoreno={otvoreno} naPrebaci={() => setOtvoreno((o) => !o)}>
            {obrazac("space-y-5")}
          </Sklopivo>
        )}
        {moj && uredjuje && obrazac(`${stil.karta} space-y-5`)}

        {poruka && (
          <p role={poruka.greska ? "alert" : "status"} className={`mt-3 text-sm font-medium ${poruka.greska ? "text-bordo" : ""}`}>
            {poruka.tekst}
          </p>
        )}
      </section>

      {children}

      <section className="mt-7" aria-labelledby="tudji-utisci">
        <h2 id="tudji-utisci" className={naslovOdeljka}>
          {T.tudji.naslov}
        </h2>
        {tudji.ucitava && <p className="text-base text-mastilo-2">{T.tudji.ucitava}</p>}
        {tudji.greska && (
          <p role="alert" className="text-base font-medium text-bordo">
            {T.tudji.greska}
          </p>
        )}
        {!tudji.ucitava && !tudji.greska && tudji.lista.length === 0 && <p className={`${stil.karta} text-sm text-mastilo-2`}>{T.tudji.nema}</p>}
        {tudji.lista.length > 0 && (
          <ul className="space-y-3">
            {tudji.lista.map((u) => (
              <TudjiUtisak key={u.id} u={u} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
