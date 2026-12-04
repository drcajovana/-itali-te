import { useId } from "react";

// Kartica koja se otvara dodirom na naslov (stranica knjige: „Напишите утисак" i „Препоручи читаоцу"). Šta je upisano
// čuva roditelj, pa se započet tekst ne gubi kad se kartica zatvori.
// Isto na pretrazi, pod „Ne nalazite knjigu?" (tamo je naslov kartice h3, jer iznad stoji h2).
export default function Sklopivo({ naslov, opis, ikona, otvoreno, naPrebaci, children, nivo: Naslov = "h2" }) {
  const id = useId();
  return (
    <div className="rounded-velik bg-povrsina shadow-senka">
      <Naslov>
        <button type="button" aria-expanded={otvoreno} aria-controls={otvoreno ? id : undefined} onClick={naPrebaci} className="flex min-h-14 w-full items-center gap-3 rounded-velik px-4 py-2.5 text-left transition active:scale-[.985]">
          <span className="flex size-9 flex-none items-center justify-center rounded-full bg-bordo-svetla text-bordo">
            <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {ikona}
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-naslov text-[15px] font-bold tracking-tight">{naslov}</span>
            {opis && <span className="block text-xs font-normal text-mastilo-2">{opis}</span>}
          </span>
          <svg viewBox="0 0 24 24" className={`size-5 flex-none fill-none stroke-mastilo-2 stroke-[1.7] ${otvoreno ? "rotate-180" : ""}`} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </Naslov>
      {otvoreno && (
        <div id={id} className="px-4 pb-4 pt-1">
          {children}
        </div>
      )}
    </div>
  );
}
