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
      <p className="text-sm text-mastilo-2">{T.koVidi}</p>
      <input ref={ulaz} type="file" accept="image/*" onChange={naIzbor} tabIndex={-1} aria-hidden="true" className="sr-only" />
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" disabled={radi} onClick={() => ulaz.current?.click()} className={stil.pilulaPuna}>
          {radi ? tekst.opste.sacekajte : clan.avatar_url ? T.promeni : T.postavi}
        </button>
        {clan.avatar_url && (
          <button type="button" disabled={radi} onClick={() => uradi(() => ukloniSliku(clan.id, clan.avatar_url))} className={stil.pilula}>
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
