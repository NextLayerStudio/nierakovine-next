import type { Subor } from './obsah'
import { pevne } from './typografia'

const DRUHY: Record<string, string> = { pdf: 'PDF', docx: 'Word', jpg: 'obrázok' }
export const druh = (adresa: string) => DRUHY[adresa.split('.').pop() ?? ''] ?? 'súbor'
export const popisok = (s: Subor) => `Stiahnuť: ${s.nazov}, ${druh(s.adresa)}`

export function Sipka({ className }: { className: string }) {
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
