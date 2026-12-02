import { useEffect, useRef } from "react";
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { premesti } from "../lib/polica-logika.js";
import { tekst } from "../lib/tekst.js";
import PlocicaKnjige from "./PlocicaKnjige.jsx";

const T = tekst.pocetna.redosled;

const manjeAnimacije = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Jedna knjiga u mreži police. Ostaje veza (dodir otvara knjigu); prevlači se zadržavanjem prsta ili povlačenjem mišem.
function Stavka({ red }) {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: red.id,
    animateLayoutChanges: () => !manjeAnimacije(),
  });
  const stil = {
    transform: CSS.Transform.toString(transform),
    transition: manjeAnimacije() ? undefined : transition,
    zIndex: isDragging ? 10 : undefined,
    WebkitTouchCallout: "none", // iPhone: zadržavanje prsta na vezi ne otvara pregled veze
  };
  return (
    <li
      ref={setNodeRef}
      style={stil}
      {...listeners}
      onContextMenu={(e) => e.preventDefault()} // Android: zadržavanje prsta ne otvara meni veze
      onDragStart={(e) => e.preventDefault()} // pregledač ne sme da povuče vezu ili sliku sam
      className={`min-w-0 select-none ${isDragging ? "scale-[1.04] opacity-90 drop-shadow-lg" : ""}`}
    >
      <PlocicaKnjige knjiga={red.knjiga} />
    </li>
  );
}

// Mreža police sa prevlačenjem. `redovi` su redovi jedne grupe (jedno stanje) u prikazanom poretku; `onPoredak(noviPoredak)` se zove kad
// čitalac pusti knjigu na novom mestu. Čuvanje i prikaz greške radi ekran. Prstom se prevlači posle kratkog zadržavanja (da se stranica i
// dalje skroluje), mišem čim se knjiga povuče; običan dodir ili klik otvara knjigu.
export default function RedosledPolice({ redovi, onPoredak }) {
  const pustena = useRef(false); // traje prevlačenje ili je upravo završeno

  // Klik koji prati puštanje ne sme da otvori knjigu. Biblioteka za prevlačenje ga zaustavlja već na document-u, pa do Reacta (onClick) i
  // ne stigne i pregledač bi sam otvorio vezu. Zato se poništava na window-u, koji klik dobija prvi.
  useEffect(() => {
    const ponisti = (e) => {
      if (pustena.current) e.preventDefault();
    };
    window.addEventListener("click", ponisti, true);
    return () => window.removeEventListener("click", ponisti, true);
  }, []);
  const senzori = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } })
  );
  const ids = redovi.map((r) => r.id);
  const naslov = (id) => redovi.find((r) => r.id === id)?.knjiga.naslov ?? "";
  const mestoOd = (id) => String(ids.indexOf(id) + 1);
  const poruka = (kljuc, id, mesto) => T.citac[kljuc].replace("{naslov}", naslov(id)).replace("{mesto}", mesto);

  const zavrsi = () => {
    pustena.current = true;
    setTimeout(() => {
      pustena.current = false;
    }, 100);
  };

  function kraj({ active, over }) {
    zavrsi();
    if (!over || active.id === over.id) return;
    const novi = premesti(redovi, ids.indexOf(active.id), ids.indexOf(over.id));
    if (novi !== redovi) onPoredak(novi);
  }

  return (
    <DndContext
      sensors={senzori}
      collisionDetection={closestCenter}
      onDragStart={() => {
        pustena.current = true;
      }}
      onDragEnd={kraj}
      onDragCancel={zavrsi}
      accessibility={{
        screenReaderInstructions: { draggable: T.citac.uputstvo },
        announcements: {
          onDragStart: ({ active }) => poruka("podignuta", active.id, mestoOd(active.id)),
          onDragOver: ({ active, over }) => (over ? poruka("iznad", active.id, mestoOd(over.id)) : undefined),
          onDragEnd: ({ active, over }) => poruka("spustena", active.id, mestoOd(over?.id ?? active.id)),
          onDragCancel: ({ active }) => poruka("odustao", active.id, mestoOd(active.id)),
        },
      }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <ul className="grid grid-cols-3 gap-x-[13px] gap-y-4 pb-2 md:grid-cols-5">
          {redovi.map((r) => (
            <Stavka key={r.id} red={r} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
