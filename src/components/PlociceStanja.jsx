// Tri stanja police kao pločice sa ikonom (stranica knjige i „Додај као" u pretrazi): obeleživač, otvorena knjiga,
// kvačica u krugu. Pločice dele širinu, ali nijedna ne može da bude uža od svoje najduže reči; kad za sve tri nema
// mesta (vrlo uzak telefon, uvećana slova), prelaze u nov red umesto da natpis izađe iz kartice.
const STANJA = ["zelim", "citam", "procitano"];

const IKONE = {
  zelim: <path d="M6.5 4h11v16l-5.5-4-5.5 4z" />,
  citam: <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" />,
  procitano: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.3 12.3l2.5 2.5 4.9-5.2" />
    </>
  ),
};

export default function PlociceStanja({ oznaka, natpisi, izabrano, onIzbor, zauzet = false }) {
  return (
    <div role="group" aria-label={oznaka} className="flex flex-wrap gap-2">
      {STANJA.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={izabrano === s}
          disabled={zauzet}
          onClick={() => onIzbor(s)}
          className="flex min-h-14 min-w-min flex-1 basis-0 flex-col items-center justify-center gap-1.5 rounded-srednji bg-pozadina px-1 py-3 text-center text-[13px] font-semibold leading-tight text-mastilo-2 transition hover:bg-bordo-svetla hover:text-bordo active:scale-[.97] disabled:opacity-60 aria-pressed:bg-bordo aria-pressed:text-white aria-pressed:shadow-senka"
        >
          <svg viewBox="0 0 24 24" className="size-6 flex-none fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {IKONE[s]}
          </svg>
          {natpisi[s]}
        </button>
      ))}
    </div>
  );
}
