import type { Subor } from './obsah'
import { pevne } from './typografia'

const DRUHY: Record<string, string> = { pdf: 'PDF', docx: 'Word', jpg: 'obrázok' }
export const druh = (adresa: string) => DRUHY[adresa.split('.').pop() ?? ''] ?? 'súbor'

/** Tlačidlo na stiahnutie súboru. */
export function Stiahnut({ subor, napis, plne = false }: { subor: Subor; napis: string; plne?: boolean }) {
  return (
    <a
      href={subor.adresa}
      download
      aria-label={`Stiahnuť: ${subor.nazov}, ${druh(subor.adresa)}`}
      className={`inline-flex items-center gap-2 rounded-lg border-2 border-fialova px-3.5 py-2 font-nadpis text-[.95rem]/[1.25] font-bold no-underline transition-colors ${plne ? 'bg-fialova text-white hover:border-tmava hover:bg-tmava' : 'bg-white text-fialova hover:bg-fialova hover:text-white'}`}
    >
      <svg className="size-4 shrink-0 fill-none stroke-current" viewBox="0 0 16 16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 2v8M4.5 7 8 10.5 11.5 7M2.5 14h11" />
      </svg>
      <span>{pevne(napis)} <span className="font-normal opacity-80">{druh(subor.adresa)}</span></span>
    </a>
  )
}
