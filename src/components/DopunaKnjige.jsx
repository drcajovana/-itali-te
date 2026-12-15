import { useEffect, useState } from "react";
import { porukaGreske } from "../lib/api.js";
import { ODLUKE_DOPUNE, predlogDopune, urediDopunu } from "../lib/dopuna-knjige.js";
import { izLinka } from "../lib/knjige.js";
import { dopuniKnjigu, ucitajPodatkeKnjige } from "../lib/nabavka.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";
import KoricaIzbor from "./KoricaIzbor.jsx";

const T = tekst.nabavka.dopuna;
const TO = tekst.nabavka.odluke;

// Dopuna knjige koju je dodao član (ekran „Набавка", samo bibliotekar i administrator): adresa stranice → izdavač, godina i korica
// (isti čitač stranice i isto preuzimanje korice kao pri unosu), pa odluka „Имамо" / „Набављамо". Ništa se ne upisuje dok se ne pritisne
// „Сачувај". Naslov, autor i ISBN se ovde ne menjaju. Roditelj dobija `onIzmena(deo)` za svaku izmenu reda (korica, pa sačuvani podaci).
export default function DopunaKnjige({ knjiga, onIzmena, onZatvori }) {
  const [podaci, setPodaci] = useState(null); // trenutno stanje knjige u bazi
  const [greskaUcitavanja, setGreskaUcitavanja] = useState(false);
  const [link, setLink] = useState("");
  const [cita, setCita] = useState(false);
  const [procitano, setProcitano] = useState(null); // izlaz predlogDopune
  const [poruka, setPoruka] = useState(null); // { tekst, greska }
  const [izdavac, setIzdavac] = useState("");
  const [godina, setGodina] = useState("");
  const [odluka, setOdluka] = useState(ODLUKE_DOPUNE.includes(knjiga.odluka) && knjiga.odluka_postavljena ? knjiga.odluka : null);
  const [cuva, setCuva] = useState(false);
  const [greskaPolja, setGreskaPolja] = useState(null);

  useEffect(() => {
    let otkazano = false;
    ucitajPodatkeKnjige(knjiga.id)
      .then((d) => {
        if (otkazano) return;
        setPodaci(d);
        setIzdavac(d.izdavac ?? "");
        setGodina(d.godina ? String(d.godina) : "");
      })
      .catch((e) => {
        console.error("podaci knjige za dopunu:", e?.kod ?? e?.code);
        if (!otkazano) setGreskaUcitavanja(true);
      });
    return () => {
      otkazano = true;
    };
  }, [knjiga.id]);

  async function procitajStranicu(e) {
    e.preventDefault();
    if (cita || !link.trim()) return;
    setCita(true);
    setPoruka(null);
    setProcitano(null);
    try {
      const odgovor = await izLinka(link.trim());
      const p = predlogDopune(knjiga, odgovor[0] ?? null);
      setProcitano(p);
      // pročitano zamenjuje samo ono što stranica zna; ostalo ostaje kako je bilo
      if (p.izdavac) setIzdavac(p.izdavac);
      if (p.godina) setGodina(p.godina);
    } catch (err) {
      console.error("dopuna, čitanje stranice:", err?.kod ?? err?.message);
      setPoruka({ tekst: porukaGreske(err), greska: true });
    }
    setCita(false);
  }

  async function sacuvaj() {
    if (cuva) return;
    const u = urediDopunu({ izdavac, godina });
    if (!u.ok) {
      setGreskaPolja(T.greske[`${u.polje}_${u.razlog}`] ?? T.greske.opsta);
      return;
    }
    setGreskaPolja(null);
    setCuva(true);
    setPoruka(null);
    try {
      const nova = await dopuniKnjigu(knjiga.id, u.podaci, odluka);
      onIzmena({ tip: "podaci", knjiga: nova });
      setPodaci((d) => ({ ...d, ...nova }));
      setPoruka({ tekst: T.sacuvano });
    } catch (err) {
      console.error("dopuna knjige:", err?.kod ?? err?.code);
      setPoruka({ tekst: err?.kod === "nema_dozvole" ? T.greske.nema_dozvole : T.greske.opsta, greska: true });
    }
    setCuva(false);
  }

  const idPolja = `dopuna-${knjiga.id}`;
  const korica = podaci?.korice_url ?? null;

  return (
    <div className="mt-3 space-y-3 rounded-srednji border border-linija bg-pozadina p-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold">{T.naslov}</h3>
        <button type="button" onClick={onZatvori} className={stil.veza}>
          {T.zatvori}
        </button>
      </div>

      {greskaUcitavanja && (
        <p role="alert" className="text-base font-medium text-bordo">
          {T.greske.ucitavanje}
        </p>
      )}
      {!podaci && !greskaUcitavanja && <p className="text-sm text-mastilo-2">{T.ucitavam}</p>}

      {podaci && (
        <>
          <form onSubmit={procitajStranicu} className="space-y-2">
            <p className="text-sm text-mastilo-2">{T.uvod}</p>
            <label htmlFor={`${idPolja}-link`} className="text-base font-medium">
              {T.link}
            </label>
            <input id={`${idPolja}-link`} type="url" inputMode="url" autoComplete="off" placeholder={T.linkPrazno} value={link} onChange={(e) => setLink(e.target.value)} className={stil.polje} />
            <button type="submit" disabled={cita || !link.trim()} className={`${stil.okvirno} disabled:opacity-60`}>
              {cita ? T.citam : T.procitaj}
            </button>
          </form>

          {procitano && (
            <div role="status" className="space-y-1 text-sm">
              {procitano.naslov && (
                <p className="font-medium">
                  {T.procitano.replace("{naslov}", procitano.naslov)}
                  {procitano.autor ? ` — ${procitano.autor}` : ""}
                </p>
              )}
              {procitano.drugaKnjiga && <p className="font-medium text-bordo">{T.drugaKnjiga}</p>}
              {procitano.nista && <p className="text-mastilo-2">{T.nista}</p>}
            </div>
          )}

          <div>
            <label htmlFor={`${idPolja}-izdavac`} className="text-base font-medium">
              {T.izdavac}
            </label>
            <input id={`${idPolja}-izdavac`} type="text" maxLength={150} value={izdavac} onChange={(e) => setIzdavac(e.target.value)} className={`${stil.polje} mt-1`} />
          </div>
          <div>
            <label htmlFor={`${idPolja}-godina`} className="text-base font-medium">
              {T.godina}
            </label>
            <input id={`${idPolja}-godina`} type="text" inputMode="numeric" maxLength={4} value={godina} onChange={(e) => setGodina(e.target.value.replace(/\D/g, ""))} className={`${stil.polje} mt-1`} />
          </div>

          <div>
            <p className="text-base font-medium">{T.korica}</p>
            <div className="mt-1">
              <KoricaIzbor
                knjigaId={knjiga.id}
                naslov={knjiga.naslov}
                predlog={procitano?.korica ?? null}
                korica={korica}
                onKorica={(adresa, izvor) => {
                  setPodaci((d) => ({ ...d, korice_url: adresa, korice_izvor: izvor }));
                  onIzmena({ tip: "korica", korice_url: adresa, korice_izvor: izvor });
                }}
              />
            </div>
          </div>

          <div role="group" aria-label={T.odluka}>
            <p className="text-base font-medium">{T.odluka}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {ODLUKE_DOPUNE.map((o) => (
                <button key={o} type="button" aria-pressed={odluka === o} onClick={() => setOdluka(odluka === o ? null : o)} className={stil.cip}>
                  {TO[o]}
                </button>
              ))}
            </div>
          </div>

          {greskaPolja && (
            <p role="alert" className="text-base font-medium text-bordo">
              {greskaPolja}
            </p>
          )}
          <button type="button" disabled={cuva} onClick={sacuvaj} className={`${stil.veliko} disabled:opacity-60`}>
            {cuva ? T.cuvam : T.sacuvaj}
          </button>
        </>
      )}

      {poruka && (
        <p role={poruka.greska ? "alert" : "status"} className={`text-base font-medium ${poruka.greska ? "text-bordo" : ""}`}>
          {poruka.tekst}
        </p>
      )}
    </div>
  );
}
