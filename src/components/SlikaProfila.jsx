import { useRef, useState } from "react";
import Avatar from "./Avatar.jsx";
import { useAuth } from "../lib/auth-context.js";
import { postaviSliku, ukloniSliku } from "../lib/slika-clana.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.slikaProfila;

// Slika na profilu: postavljanje, zamena i uklanjanje. Telefon pri izboru sam nudi kameru i galeriju.
export default function SlikaProfila() {
  const { clan, osveziClana } = useAuth();
  const ulaz = useRef(null);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState(null);

  async function uradi(posao) {
    if (radi) return;
    setRadi(true);
    setGreska(null);
    try {
      await posao();
      await osveziClana();
    } catch (e) {
      console.error("slika profila:", e?.kod ?? e?.message);
      setGreska(T.greske[e?.kod] ?? T.greske.opsta);
    }
    setRadi(false);
  }

  function naIzbor(e) {
    const fajl = e.target.files?.[0];
    e.target.value = ""; // da se isti fajl može izabrati ponovo posle greške
    if (fajl) uradi(() => postaviSliku(clan.id, fajl, clan.avatar_url));
  }

  return (
    <section aria-label={T.naslov} className={`${stil.karta} mt-4 flex flex-col items-center gap-3 text-center`}>
      <Avatar id={clan.id} nadimak={clan.nadimak || clan.ime} slika={clan.avatar_url} velicina="profil" />
      <input ref={ulaz} type="file" accept="image/*" onChange={naIzbor} tabIndex={-1} aria-hidden="true" className="sr-only" />
      <div className="flex w-full max-w-sm flex-col gap-2 sm:flex-row">
        <button type="button" disabled={radi} onClick={() => ulaz.current?.click()} className={`${stil.veliko} flex flex-1 items-center justify-center gap-2 disabled:opacity-60`}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 flex-none fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3V19H4zM12 16.2a3.4 3.4 0 100-6.8 3.4 3.4 0 000 6.8z" />
          </svg>
          {radi ? tekst.opste.sacekajte : clan.avatar_url ? T.promeni : T.postavi}
        </button>
        {clan.avatar_url && (
          <button type="button" disabled={radi} onClick={() => uradi(() => ukloniSliku(clan.id, clan.avatar_url))} className={`${stil.okvirno} flex flex-1 items-center justify-center gap-2 disabled:opacity-60`}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 flex-none fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 11v5M13.5 11v5" />
            </svg>
            {T.ukloni}
          </button>
        )}
      </div>
      {greska && (
        <p role="alert" className="text-base font-medium text-bordo">
          {greska}
        </p>
      )}
    </section>
  );
}
