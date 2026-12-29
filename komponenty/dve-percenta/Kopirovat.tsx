'use client'

import { useEffect, useRef, useState } from 'react'

/** Záloha pre staršie prehliadače a stránky bez prístupu k schránke. */
function kopirujPostaru(text: string) {
  const pole = document.createElement('textarea')
  pole.value = text
  pole.style.cssText = 'position:fixed;opacity:0'
  document.body.append(pole)
  pole.select()
  const ok = document.execCommand('copy')
  pole.remove()
  return ok
}

async function kopiruj(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return kopirujPostaru(text)
  }
}

export function Kopirovat({ text, napis }: { text: string; napis: string }) {
  const [sprava, setSprava] = useState('')
  const casovac = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(casovac.current), [])

  async function klik() {
    setSprava((await kopiruj(text)) ? 'Skopírované' : 'Nepodarilo sa')
    clearTimeout(casovac.current)
    casovac.current = setTimeout(() => setSprava(''), 2000)
  }

  return (
    <>
      <button
        type="button"
        onClick={klik}
        aria-label={napis}
        className="inline-flex min-w-[12.4rem] cursor-pointer appearance-none items-center gap-[.6rem] rounded-[.6rem] bg-white px-[1.2rem] py-[.8rem] font-nadpis text-base/[1.2] font-extrabold text-fialova transition-colors hover:bg-bleda focus-visible:outline-white"
      >
        <svg className="size-[1.2rem] fill-none stroke-current" viewBox="0 0 20 20" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <rect x="7" y="7" width="10" height="10" rx="2" />
          <path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
        </svg>
        <span>{sprava || napis}</span>
      </button>
      <span role="status" className="sr-only">{sprava}</span>
    </>
  )
}
