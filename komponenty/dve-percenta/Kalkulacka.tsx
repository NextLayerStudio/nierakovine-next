'use client'

import { useState } from 'react'

const PODIELY = [1, 2, 3] as const

function vypocet(dan: string, podiel: number) {
  const suma = Number(dan.replace(/[\s€]/g, '').replace(',', '.'))
  if (!dan.trim() || !Number.isFinite(suma) || suma < 0) return 'Zadajte sumu'
  return `${(Math.round(suma * podiel) / 100).toLocaleString('sk-SK', { minimumFractionDigits: 2 })}\u00a0€`
}

export function Kalkulacka() {
  const [dan, setDan] = useState('1200')
  const [podiel, setPodiel] = useState<number>(2)

  return (
    <form onSubmit={(e) => e.preventDefault()} className="rounded-[.8rem] border border-linka bg-white p-7 shadow-[8px_8px_0_var(--color-jemna)]">
      <label htmlFor="dp-dan" className="mb-[.4rem] block font-nadpis text-base/[1.3] font-bold text-atrament">Zaplatená daň v&nbsp;eurách</label>
      <input
        id="dp-dan"
        inputMode="decimal"
        autoComplete="off"
        value={dan}
        onChange={(e) => setDan(e.target.value)}
        className="m-0 h-[3.4rem] w-full rounded-lg border-[1.5px] border-pole bg-[#fcf8fd] px-4 py-0 font-nadpis text-[1.4rem] font-extrabold text-atrament"
      />
      <fieldset className="mt-[1.1rem] flex min-w-0 gap-2">
        <legend className="mb-[.4rem] block font-nadpis text-base/[1.3] font-bold text-atrament">Podiel</legend>
        {PODIELY.map((p) => (
          <label key={p} className="relative m-0 flex-1">
            <input
              type="radio"
              name="dp-podiel"
              value={p}
              checked={podiel === p}
              onChange={() => setPodiel(p)}
              className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0"
            />
            <span className="block rounded-lg border-[1.5px] border-pole p-[.6rem] text-center font-nadpis text-[1.05rem]/[1.3] font-bold text-fialova peer-checked:border-fialova peer-checked:bg-fialova peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ruzova">
              {p}&nbsp;%
            </span>
          </label>
        ))}
      </fieldset>
      <p className="mt-[1.4rem] flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-dashed border-prerus pt-[1.1rem]">
        <span>Pacientom pomôžete sumou</span>
        <output htmlFor="dp-dan" className="font-ruka text-[3.2rem]/none font-bold text-fialova">{vypocet(dan, podiel)}</output>
      </p>
    </form>
  )
}
