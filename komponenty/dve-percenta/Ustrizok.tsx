'use client'

import { useEffect, useRef, useState } from 'react'

const CISLO = 'leading-none font-black tracking-[-.03em]'
const POPIS = 'mt-2 text-[1.05rem]/[1.3] font-bold max-sm:text-[.95rem]'

/** 50 € dane, z ktorých sa kúsok za 1 € odtrhne, keď k nemu návštevník príde. */
export function Ustrizok() {
  const obal = useRef<HTMLDivElement>(null)
  // Na serveri a bez JavaScriptu je kúsok odtrhnutý.
  const [odtrhnuty, setOdtrhnuty] = useState(true)

  useEffect(() => {
    if (!obal.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setOdtrhnuty(false)
    const pozorovatel = new IntersectionObserver(([z]) => {
      if (!z.isIntersecting) return
      setOdtrhnuty(true)
      pozorovatel.disconnect()
    }, { threshold: 0.6 })
    pozorovatel.observe(obal.current)
    return () => pozorovatel.disconnect()
  }, [])

  return (
    <div ref={obal} role="img" aria-label="Z 50 € dane ide 49 € štátu a 1 € môžete venovať pacientom" className="mt-9 flex max-w-[31rem] font-nadpis text-fialova">
      <div className="perforacia-vpravo flex min-h-46 flex-1 flex-col justify-between bg-white px-6 py-[1.3rem] max-sm:min-h-38 max-sm:p-[1.1rem]">
        <span className="text-[1.05rem] font-bold">Vaša daň</span>
        <b className={`text-[clamp(3.6rem,9vw,5.2rem)] ${CISLO}`}>50&nbsp;€</b>
        <small className={POPIS}>49&nbsp;€ ide štátu</small>
      </div>
      <div
        className={`perforacia-vlavo flex min-h-46 w-42 origin-bottom-left flex-col justify-end bg-ruzova py-[1.3rem] pr-6 pl-[1.7rem] text-white motion-safe:transition-transform motion-safe:delay-350 motion-safe:duration-800 motion-safe:ease-[cubic-bezier(.3,1.5,.5,1)] max-sm:min-h-38 max-sm:w-32 max-sm:py-[1.1rem] max-sm:pr-[1.1rem] max-sm:pl-[1.2rem] ${odtrhnuty ? 'translate-x-4 -translate-y-[.6rem] rotate-6 max-sm:translate-x-[.4rem] max-sm:-translate-y-2 max-sm:rotate-5' : ''}`}
      >
        <b className={`text-[clamp(3rem,7vw,3.9rem)] ${CISLO}`}>1&nbsp;€</b>
        <small className={POPIS}>pre pacientov</small>
      </div>
    </div>
  )
}
