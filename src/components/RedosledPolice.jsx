import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { premesti } from "../lib/polica-logika.js";
import { tekst } from "../lib/tekst.js";
import Korica from "./Korica.jsx";

const T = tekst.pocetna.redosled;

const manjeAnimacije = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Strelica({ levo }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={levo ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

// Jedna knjiga u režimu uređivanja: nije veza (prevlačenje ne sme da otvori knjigu), a ceo element je ručka za prevlačenje.
// Dugmići za pomeranje za jedno mesto su za one kojima prevlačenje ne ide (tastatura, dodir bez zadržavanja).
function Stavka({ red, mesto, ukupno, onPomeri }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: red.id,
    animateLayoutChanges: () => !manjeAnimacije(),
  });
  const { knjiga } = red;
  const stil = {
    transform: CSS.Transform.toString(transform),
    transition: manjeAnimacije() ? undefined : transition,
    zIndex: isDragging ? 10 : undefined,
  };
  return (
    <li ref={setNodeRef} style={stil} className={`min-w-0 ${isDragging ? "opacity-80" : ""}`}>
      <div {...attributes} {...listeners} className="min-h-11 cursor-grab touch-manipulation select-none rounded-mali outline-offset-2 active:cursor-grabbing">
        <div className="relative">
          <Korica knjiga={knjiga} autor={knjiga.autor} velicina="puna" />
        </div>
        <span className="mt-2 line-clamp-2 block break-words text-[12.5px] font-medium leading-tight">{knjiga.naslov}</span>
      </div>
      <div className="mt-1 flex gap-1">
        <button
          type="button"
          disabled={mesto === 0}
          onClick={() => onPomeri(mesto, mesto - 1)}
          aria-label={T.ranije.replace("{naslov}", knjiga.naslov)}
          className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-povrsina text-bordo shadow-senka transition active:scale-[.95] disabled:opacity-30"
        >
          <Strelica levo />
        </button>
        <button
          type="button"
          disabled={mesto === ukupno - 1}
          onClick={() => onPomeri(mesto, mesto + 1)}
          aria-label={T.kasnije.replace("{naslov}", knjiga.naslov)}
          className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-povrsina text-bordo shadow-senka transition active:scale-[.95] disabled:opacity-30"
        >
          <Strelica />
        </button>
      </div>
    </li>
  );
}

// Mreža police u režimu uređivanja. `redovi` su redovi jedne grupe (jedno stanje) u prikazanom poretku; `onPoredak(noviPoredak)` se zove
// kad čitalac pomeri knjigu. Čuvanje i prikaz greške radi ekran. Mišem se prevlači odmah, prstom posle kratkog zadržavanja (da se stranica i
// dalje skroluje), a tastatura i dugmići rade bez prevlačenja.
export default function RedosledPolice({ redovi, onPoredak }) {
  const senzori = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ids = redovi.map((r) => r.id);
  const naslov = (id) => redovi.find((r) => r.id === id)?.knjiga.naslov ?? "";
  const mestoOd = (id) => String(ids.indexOf(id) + 1);
  const poruka = (kljuc, id, mesto) => T.citac[kljuc].replace("{naslov}", naslov(id)).replace("{mesto}", mesto);

  const pomeri = (od, ka) => {
    const novi = premesti(redovi, od, ka);
    if (novi !== redovi) onPoredak(novi);
  };

  function kraj({ active, over }) {
    if (!over || active.id === over.id) return;
    pomeri(ids.indexOf(active.id), ids.indexOf(over.id));
  }

  return (
    <DndContext
      sensors={senzori}
      collisionDetection={closestCenter}
      onDragEnd={kraj}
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
        <ul aria-label={T.zaglavljeno} className="grid grid-cols-3 gap-x-[13px] gap-y-4 pb-2 md:grid-cols-5">
          {redovi.map((r, i) => (
            <Stavka key={r.id} red={r} mesto={i} ukupno={redovi.length} onPomeri={pomeri} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
