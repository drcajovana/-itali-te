import { useEffect, useState } from "react";
import { bojaAvatara, inicijaliNadimka } from "../lib/citaoci-logika.js";
import { adresaSlike } from "../lib/slika-clana.js";

const VELICINE = { sitna: "size-9 text-xs", mala: "size-11 text-[13px]", velika: "size-14 text-lg", profil: "size-24 text-3xl" };

// Krug sa slikom člana, a bez nje sa inicijalima nadimka (prototip: .avatar). Boja je iz teme, po id-u člana.
// `slika` je putanja u bucket-u; link dobija samo onaj koga Storage politika pušta. `natpis` zamenjuje inicijale
// (zaglavlje: inicijali imena prijavljenog člana).
export default function Avatar({ id, nadimak, slika = null, natpis = null, velika = false, velicina = null }) {
  const [ucitana, setUcitana] = useState(null); // { slika, adresa }

  useEffect(() => {
    if (!slika) return;
    let otkazano = false;
    adresaSlike(slika).then((adresa) => !otkazano && setUcitana({ slika, adresa }));
    return () => {
      otkazano = true;
    };
  }, [slika]);

  const adresa = slika && ucitana?.slika === slika ? ucitana.adresa : null;

  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center overflow-hidden rounded-full font-semibold text-white ${bojaAvatara(id)} ${VELICINE[velicina ?? (velika ? "velika" : "mala")]}`}
    >
      {adresa ? <img src={adresa} alt="" className="size-full object-cover" onError={() => setUcitana(null)} /> : (natpis ?? inicijaliNadimka(nadimak))}
    </span>
  );
}
