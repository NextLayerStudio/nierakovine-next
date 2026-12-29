'use client'

import { useState, type ReactNode } from 'react'
import { pevne } from './typografia'

const PODIELY = [
  { podiel: 1, kto: '1 % venujú firmy, ktoré nedarovali aspoň 0,5 % z dane na verejnoprospešný účel.', najmenej: 8 },
  { podiel: 2, kto: '2 % venujú zamestnanci, ľudia s vlastným priznaním a firmy, ktoré darovali aspoň 0,5 % z dane.', najmenej: 3 },
  { podiel: 3, kto: '3 % venujú dobrovoľníci, ktorí v roku 2026 odpracovali aspoň 40 hodín.', najmenej: 3 },
]

function vypocet(dan: string, podiel: number) {
  const suma = Number(dan.replace(/[\s€]/g, '').replace(',', '.'))
  return dan.trim() && Number.isFinite(suma) && suma >= 0 ? Math.round(suma * podiel) / 100 : null
}

/** Veta na doplnenie: nadpis (`children`), daň a podiel vľavo, výsledok na prilepenom papieriku v strede vpravo. */
export function Kalkulacka({ children }: { children: ReactNode }) {
  const [dan, setDan] = useState('1200')
  const [vybrany, setVybrany] = useState(PODIELY[1])
  const suma = vypocet(dan, vybrany.podiel)
  const vysledok = suma === null ? 'Zadajte sumu' : `${suma.toLocaleString('sk-SK', { minimumFractionDigits: 2 })}\u00a0€`
  const malo = suma !== null && suma < vybrany.najmenej

  return (
    <form onSubmit={(e) => e.preventDefault()} className="grid items-center gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
      <div>
        {children}
        <div className="mt-10 font-nadpis text-[clamp(1.6rem,3.6vw,2.4rem)]/[1.25] font-extrabold tracking-[-.015em] text-atrament">
          <p className="flex flex-wrap items-baseline gap-x-[.35em]">
            <label htmlFor="dp-dan">Moja daň za rok je</label>
            <span className="inline-flex max-w-full items-baseline gap-[.15em] border-b-4 border-ruzova text-fialova focus-within:border-fialova">
              <input
                id="dp-dan"
                inputMode="decimal"
                autoComplete="off"
                value={dan}
                onChange={(e) => setDan(e.target.value)}
                style={{ width: `${Math.max(dan.length, 3) + 0.2}ch` }}
                className="m-0 h-[1.5em] max-w-[8em] min-w-0 rounded-none bg-transparent p-0 text-right font-nadpis text-[1em] font-black text-fialova tabular-nums focus-visible:outline-none"
              />
              €
            </span>
          </p>
          <div role="radiogroup" aria-labelledby="dp-podiel-h" className="mt-7 flex flex-wrap items-center gap-x-[.45em] gap-y-2">
            <span id="dp-podiel-h">a&nbsp;venujem z&nbsp;nej</span>
            <span className="inline-flex gap-[.3em]">
              {PODIELY.map((p) => (
                <label key={p.podiel} className="relative m-0 inline-block">
                  <input
                    type="radio"
                    name="dp-podiel"
                    value={p.podiel}
                    checked={vybrany === p}
                    onChange={() => setVybrany(p)}
                    className="peer absolute inset-0 z-1 m-0 size-full cursor-pointer opacity-0"
                  />
                  <span className={`inline-block rounded-md px-[.25em] py-[.1em] whitespace-nowrap peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ruzova ${vybrany === p ? 'zakruzkovane font-black text-fialova' : 'text-[#8a6a94] peer-hover:text-fialova'}`}>
                    {p.podiel}&nbsp;%
                  </span>
                </label>
              ))}
            </span>
          </div>
          <p className="mt-7 max-w-[32rem] font-telo text-[1.0625rem]/[1.6] font-normal tracking-normal text-popis lg:min-h-[3.2em]">{pevne(vybrany.kto)}</p>
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-[27rem] rotate-2 bg-white px-6 pt-10 pb-9 text-center shadow-[0_18px_32px_-18px_rgba(62,23,72,.55),0_0_0_1px_rgba(62,23,72,.06)] lg:max-w-none">
        <span aria-hidden="true" className="absolute -top-[.8rem] left-1/2 -ml-11 h-[1.6rem] w-22 -rotate-3 bg-jemna/78 shadow-[0_1px_2px_rgba(62,23,72,.1)]" />
        <p className="font-nadpis text-[1.15rem] font-bold text-atrament">Pacientom tak pomôžem sumou</p>
        <output
          htmlFor="dp-dan"
          className={`mt-3 block font-ruka leading-none font-bold whitespace-nowrap text-fialova ${vysledok.length > 11 ? 'text-[clamp(2.4rem,9vw,3.4rem)]' : 'text-[clamp(3.6rem,15vw,5.6rem)]'}`}
        >
          {vysledok}
        </output>
        <p className="mt-4 text-base/normal text-popis">
          {malo ? pevne(`Úrad pošle najmenej ${vybrany.najmenej} €, menšia suma sa poukázať nedá.`) : 'Vás to nestojí nič navyše.'}
        </p>
      </div>
    </form>
  )
}
