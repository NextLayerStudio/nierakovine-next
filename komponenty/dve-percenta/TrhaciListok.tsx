'use client'

import { useState } from 'react'
import type { Subor } from './obsah'
import { Sipka, druh, popisok } from './Stiahnut'
import { pevne } from './typografia'

/** Hlavné tlačivo ako farebný lístok. Po kliknutí sa súbor stiahne a ústrižok sa natrhne. */
export function TrhaciListok({ subor: s, farba }: { subor: Subor; farba: string }) {
  const [stiahnute, setStiahnute] = useState(0)

  return (
    <a
      href={s.adresa}
      download
      aria-label={popisok(s)}
      onClick={() => setStiahnute((n) => n + 1)}
      className="group flex text-white no-underline transition-[translate] duration-150 hover:-translate-y-1"
    >
      <span className={`perforacia-vpravo flex-1 rounded-l-[.9rem] py-7 pr-6 pl-7 max-sm:py-6 max-sm:pl-5 ${farba}`}>
        <span className="block font-nadpis text-[1.45rem]/[1.2] font-extrabold tracking-[-.01em]">{pevne(s.nazov)}</span>
        <span className="mt-1.5 block text-base/normal">{pevne(s.ucel)}</span>
        {s.predvyplnene && <span className="rukou mt-3 block text-[1.45rem] text-jemna">naše údaje sú už vyplnené</span>}
      </span>
      {/* Zmena kľúča spustí animáciu odznova aj pri ďalšom kliknutí. */}
      <span
        key={stiahnute}
        className={`perforacia-vlavo flex w-32 flex-col items-center justify-center gap-2 rounded-r-[.9rem] text-center font-nadpis text-base/[1.2] font-extrabold max-sm:w-26 ${farba} ${stiahnute ? 'origin-bottom-left translate-x-[3px] rotate-(--natrhnutie) [--natrhnutie:6deg] max-sm:[--natrhnutie:4deg] motion-safe:animate-natrhnutie' : ''}`}
      >
        {stiahnute ? (
          <>
            <svg className="size-8 shrink-0 fill-none stroke-current" viewBox="0 0 16 16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2.5 8.5 6.5 12.5 13.5 4" />
            </svg>
            <span>Stiahnuť<br />znova</span>
          </>
        ) : (
          <>
            <Sipka className="size-8 transition-[translate] duration-150 group-hover:translate-y-1" />
            Stiahnuť
            <span className="text-[.85rem] font-normal">{druh(s.adresa)}</span>
          </>
        )}
      </span>
    </a>
  )
}
