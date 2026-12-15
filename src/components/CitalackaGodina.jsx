import { useState } from "react";
import TrakaNapretka from "./TrakaNapretka.jsx";
import { useAuth } from "../lib/auth-context.js";
import { sacuvajCilj } from "../lib/godina.js";
import { brojSaTackom, godineSaPodacima, pregledGodine, procenatCilja, uredjenCilj } from "../lib/godina-logika.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.citalackaGodina;
const C = T.cilj;

const samoCifre = (v) => v.replace(/\D/g, "").slice(0, 3);
const popuni = (s, vrednosti) => Object.entries(vrednosti).reduce((r, [k, v]) => r.replace(`{${k}}`, String(v)), s);

// Pločica sa brojem (kao „Ваша шифра за позив" na profilu: Onest, bordo).
function Plocica({ naziv, vrednost, siroka }) {
  return (
    <div className={`rounded-srednji bg-pozadina p-3 ${siroka ? "col-span-2" : ""}`}>
      <dt className="text-sm text-mastilo-2">{naziv}</dt>
      <dd className="mt-0.5 font-naslov text-2xl font-bold tabular-nums tracking-[-0.03em] text-bordo">{vrednost}</dd>
    </div>
  );
}

// „Моја читалачка година": cilj i brojke za izabranu godinu (tekuća, ili ranija u kojoj je nešto pročitano ili postavljen cilj).
// `podaci` je { redovi, ocene, ciljevi } iz godina.js; `onCilj(novi)` javlja sačuvan cilj.
export default function CitalackaGodina({ podaci, tekuca, onCilj }) {
  const { clan } = useAuth();
  const [godina, setGodina] = useState(tekuca);
  const [menja, setMenja] = useState(false);
  const [polje, setPolje] = useState("");
  const [greska, setGreska] = useState(null);
  const [saljem, setSaljem] = useState(false);

  const godine = godineSaPodacima(podaci.redovi, podaci.ciljevi, tekuca);
  const pregled = pregledGodine(podaci.redovi, podaci.ocene, godina);
  const cilj = podaci.ciljevi.find((c) => c.godina === godina)?.broj ?? null;
  const unosCilja = godina === tekuca && (menja || cilj === null); // cilj se postavlja samo za tekuću godinu

  function izaberi(g) {
    setGodina(g);
    setMenja(false);
    setGreska(null);
  }

  function otvori() {
    setPolje(cilj ? String(cilj) : "");
    setGreska(null);
    setMenja(true);
  }

  async function sacuvaj(e) {
    e.preventDefault();
    if (saljem) return;
    const broj = uredjenCilj(polje);
    if (broj === null) return setGreska(C.neispravan);
    setSaljem(true);
    setGreska(null);
    try {
      onCilj(await sacuvajCilj(clan.id, godina, broj));
      setMenja(false);
    } catch (err) {
      console.error("cilj:", err);
      setGreska(C.greska);
    }
    setSaljem(false);
  }

  return (
    <>
      <h2 className={stil.odeljak}>{T.naslov}</h2>
      <section aria-label={T.naslov} className={`${stil.karta} space-y-4`}>
        {godine.length > 1 ? (
          <div role="group" aria-label={T.godineOznaka} className="flex flex-wrap gap-2">
            {godine.map((g) => (
              <button key={g} type="button" aria-pressed={g === godina} onClick={() => izaberi(g)} className={stil.cip}>
                {g}
              </button>
            ))}
          </div>
        ) : (
          <p className="font-naslov text-2xl font-bold tracking-wide text-bordo">{godina}</p>
        )}

        {cilj !== null && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold">{popuni(C.naslov, { godina })}</p>
              <span className="font-naslov text-[17px] font-bold tabular-nums tracking-[-0.03em] text-bordo">{popuni(C.napredak, { n: pregled.knjiga, cilj })}</span>
            </div>
            <TrakaNapretka procenat={procenatCilja(pregled.knjiga, cilj)} oznaka={C.oznaka} />
            {pregled.knjiga >= cilj && <p className="text-sm font-medium text-bordo">{C.ispunjen}</p>}
            {godina === tekuca && !menja && (
              <div className="flex justify-center">
                <button type="button" onClick={otvori} className={stil.veza}>
                  {C.izmeni}
                </button>
              </div>
            )}
          </div>
        )}

        {unosCilja && (
          <form onSubmit={sacuvaj} className="space-y-2">
            <div className="flex items-end gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
                {popuni(C.pitanje, { godina })}
                <input inputMode="numeric" autoComplete="off" value={polje} onChange={(e) => { setPolje(samoCifre(e.target.value)); setGreska(null); }} className={`${stil.polje} tabular-nums`} />
              </label>
              <button type="submit" disabled={saljem} className={`${stil.malo} shrink-0`}>
                {cilj === null ? C.postavi : C.sacuvaj}
              </button>
            </div>
            {cilj !== null && (
              <div className="flex justify-center">
                <button type="button" onClick={() => setMenja(false)} className={stil.veza}>
                  {C.odustani}
                </button>
              </div>
            )}
            <p className="text-sm text-mastilo-2">{C.pomoc}</p>
            {greska && (
              <p role="alert" className="text-sm font-medium text-bordo">
                {greska}
              </p>
            )}
          </form>
        )}

        {pregled.knjiga === 0 ? (
          <div className="space-y-1">
            <p className="text-base">{popuni(T.prazno, { godina })}</p>
            {godina === tekuca && <p className="text-sm text-mastilo-2">{T.praznoPomoc}</p>}
          </div>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-2">
              <Plocica naziv={T.knjiga} vrednost={pregled.knjiga} siroka={!pregled.strane} />
              {pregled.strane && <Plocica naziv={pregled.strane.nepotpuno ? T.straneNajmanje : T.strane} vrednost={brojSaTackom(pregled.strane.zbir)} />}
            </dl>
            {(pregled.zanr || pregled.najbolja) && (
              <dl>
                {pregled.zanr && (
                  <div className="border-b border-linija py-3 first:pt-0 last:border-b-0 last:pb-0">
                    <dt className="text-sm text-mastilo-2">{T.zanr}</dt>
                    <dd className="mt-1 text-base font-medium">{pregled.zanr}</dd>
                  </div>
                )}
                {pregled.najbolja && (
                  <div className="border-b border-linija py-3 first:pt-0 last:border-b-0 last:pb-0">
                    <dt className="text-sm text-mastilo-2">{T.najbolja}</dt>
                    <dd className="mt-1 text-base font-medium">
                      {pregled.najbolja.naslov}
                      <span className="block text-sm font-normal text-mastilo-2">
                        {pregled.najbolja.autor ? `${pregled.najbolja.autor} · ` : ""}
                        {popuni(T.ocena, { ocena: pregled.najbolja.ocena })}
                      </span>
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </>
        )}
      </section>
    </>
  );
}
