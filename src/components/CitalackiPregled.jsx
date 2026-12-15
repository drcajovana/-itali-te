import { useEffect, useState } from "react";
import CitalackaGodina from "./CitalackaGodina.jsx";
import Skeleton from "./Skeleton.jsx";
import Znacke from "./Znacke.jsx";
import { useAuth } from "../lib/auth-context.js";
import { ucitajPregled } from "../lib/godina.js";
import { stil } from "../lib/stil.js";
import { tekst } from "../lib/tekst.js";

const T = tekst.citalackaGodina;

// Na profilu: „Моја читалачка година" i „Значке". Podatke učitava jednom (moje pročitane knjige, moje ocene, moji ciljevi), pa ih dele oba odeljka.
export default function CitalackiPregled() {
  const { clan } = useAuth();
  const [stanje, setStanje] = useState({ ucitava: true, greska: false, podaci: null });
  const [pokusaj, setPokusaj] = useState(0);

  useEffect(() => {
    let otkazano = false;
    ucitajPregled(clan.id)
      .then((podaci) => !otkazano && setStanje({ ucitava: false, greska: false, podaci }))
      .catch((e) => {
        console.error("čitalačka godina:", e);
        if (!otkazano) setStanje({ ucitava: false, greska: true, podaci: null });
      });
    return () => {
      otkazano = true;
    };
  }, [clan.id, pokusaj]);

  // sačuvan cilj zamenjuje stari za istu godinu, bez ponovnog učitavanja
  function upisanCilj(novi) {
    setStanje((s) => ({ ...s, podaci: { ...s.podaci, ciljevi: [...s.podaci.ciljevi.filter((c) => c.godina !== novi.godina), novi] } }));
  }

  const { ucitava, greska, podaci } = stanje;

  if (ucitava) return <Skeleton blokova={1} visina="h-40" razmak="mt-7" />;

  if (greska) {
    return (
      <div role="alert" className={`${stil.karta} mt-7 space-y-3`}>
        <p className="text-base font-medium text-bordo">{T.greska}</p>
        <button
          type="button"
          onClick={() => {
            setStanje({ ucitava: true, greska: false, podaci: null });
            setPokusaj((n) => n + 1);
          }}
          className={stil.veliko}
        >
          {T.ponovo}
        </button>
      </div>
    );
  }

  return (
    <>
      <CitalackaGodina podaci={podaci} tekuca={new Date().getFullYear()} onCilj={upisanCilj} />
      <Znacke podaci={podaci} />
    </>
  );
}
