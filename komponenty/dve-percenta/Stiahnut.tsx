import type { Subor } from './obsah'
import { pevne } from './typografia'

const DRUHY: Record<string, string> = { pdf: 'PDF', docx: 'Word', jpg: 'obrázok' }
const druh = (adresa: string) => DRUHY[adresa.split('.').pop() ?? ''] ?? 'súbor'
const popisok = (s: Subor) => `Stiahnuť: ${s.nazov}, ${druh(s.adresa)}`

function Sipka({ className }: { className: string }) {
  return (
    <svg className={`shrink-0 fill-none stroke-current ${className}`} viewBox="0 0 16 16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 2v8M4.5 7 8 10.5 11.5 7M2.5 14h11" />
    </svg>
  )
}

/** Malé tlačidlo s názvom súboru, používa sa pri krokoch postupu. */
export function Stiahnut({ subor: s }: { subor: Subor }) {
  return (
    <a href={s.adresa} download aria-label={popisok(s)} className="inline-flex items-center gap-2 rounded-lg border-2 border-fialova bg-white px-3.5 py-2 font-nadpis text-[.95rem]/[1.25] font-bold text-fialova no-underline transition-colors hover:bg-fialova hover:text-white">
      <Sipka className="size-4" />
      <span>{pevne(s.nazov)} <span className="font-normal opacity-80">{druh(s.adresa)}</span></span>
    </a>
  )
}

/** Hlavné tlačivo ako farebný lístok s ústrižkom na stiahnutie. */
export function Listok({ subor: s, farba }: { subor: Subor; farba: string }) {
  return (
    <a href={s.adresa} download aria-label={popisok(s)} className="group flex text-white no-underline transition-[translate] duration-150 hover:-translate-y-1">
      <span className={`perforacia-vpravo flex-1 rounded-l-[.9rem] py-7 pr-6 pl-7 max-sm:py-6 max-sm:pl-5 ${farba}`}>
        <span className="block font-nadpis text-[1.45rem]/[1.2] font-extrabold tracking-[-.01em]">{pevne(s.nazov)}</span>
        <span className="mt-1.5 block text-base/normal">{pevne(s.ucel)}</span>
        {s.predvyplnene && <span className="rukou mt-3 block text-[1.45rem] text-jemna">naše údaje sú už vyplnené</span>}
      </span>
      <span className={`perforacia-vlavo flex w-32 flex-col items-center justify-center gap-2 rounded-r-[.9rem] font-nadpis text-base/[1.2] font-extrabold max-sm:w-26 ${farba}`}>
        <Sipka className="size-8 transition-[translate] duration-150 group-hover:translate-y-1" />
        Stiahnuť
        <span className="text-[.85rem] font-normal">{druh(s.adresa)}</span>
      </span>
    </a>
  )
}

/** Ďalší súbor ako pokojný riadok, klikací po celej šírke. */
export function Riadok({ subor: s }: { subor: Subor }) {
  return (
    <a href={s.adresa} download aria-label={popisok(s)} className="group flex items-center gap-5 border-b border-linka py-4 no-underline">
      <span className="flex-1">
        <span className="block font-nadpis text-[1.1rem]/[1.3] font-bold text-atrament group-hover:text-fialova group-hover:underline group-hover:decoration-ruzova group-hover:decoration-2 group-hover:underline-offset-4">{pevne(s.nazov)}</span>
        <span className="mt-0.5 block text-base/normal text-popis">{pevne(s.ucel)}</span>
      </span>
      <span className="text-[.9rem] text-popis">{druh(s.adresa)}</span>
      <span className="grid size-11 place-items-center rounded-full bg-bleda text-fialova transition-colors group-hover:bg-fialova group-hover:text-white"><Sipka className="size-[1.1rem]" /></span>
    </a>
  )
}
