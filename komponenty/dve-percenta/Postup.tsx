'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { POSTUPY, type Postup as TPostup } from './obsah'
import { Stiahnut } from './Stiahnut'
import { pevne } from './typografia'

const VOLBA = 'rounded-[.6rem] border-2 px-[1.4rem] py-[.85rem] font-nadpis text-[1.05rem]/[1.2] font-extrabold no-underline transition-colors max-sm:text-center'
const VOLBA_ANO = 'border-fialova bg-fialova text-white shadow-[4px_4px_0_var(--color-jemna)]'
const VOLBA_NIE = 'border-linka bg-[#fcf8fd] text-fialova hover:border-fialova'

function zAdresy() {
  const id = location.hash.slice(1)
  return POSTUPY.some((p) => p.id === id) ? id : null
}

/** Karty zamestnanec / priznanie / firma. Vybraná karta je aj v adrese (#firma), aby sa dala poslať odkazom. */
export function Postup() {
  const [vybrany, setVybrany] = useState(POSTUPY[0].id)
  const sekcia = useRef<HTMLElement>(null)
  const karty = useRef<(HTMLAnchorElement | null)[]>([])

  useEffect(() => {
    const id = zAdresy()
    if (id) {
      setVybrany(id)
      sekcia.current?.scrollIntoView()
    }
    const zmena = () => {
      const nove = zAdresy()
      if (!nove) return
      setVybrany(nove)
      sekcia.current?.scrollIntoView()
    }
    addEventListener('hashchange', zmena)
    return () => removeEventListener('hashchange', zmena)
  }, [])

  function vyber(i: number) {
    setVybrany(POSTUPY[i].id)
    history.replaceState(null, '', `#${POSTUPY[i].id}`)
  }
  function klik(e: MouseEvent, i: number) {
    e.preventDefault()
    vyber(i)
  }
  function klaves(e: KeyboardEvent, i: number) {
    const posun = { ArrowRight: 1, ArrowLeft: -1, ' ': 0 }[e.key]
    if (posun === undefined) return
    e.preventDefault()
    const dalsi = (i + posun + POSTUPY.length) % POSTUPY.length
    karty.current[dalsi]?.focus()
    vyber(dalsi)
  }

  return (
    <section ref={sekcia} id="postup" className="scroll-mt-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
      <div className="mx-auto max-w-[70rem] px-5 md:px-8">
        <h2>Ako platíte daň?</h2>
        <div role="tablist" aria-label="Ako platíte daň" className="mt-6 mb-12 flex flex-wrap gap-[.6rem] max-sm:flex-col">
          {POSTUPY.map((p, i) => (
            <a
              key={p.id}
              ref={(el) => { karty.current[i] = el }}
              role="tab"
              id={`t-${p.id}`}
              href={`#${p.id}`}
              aria-controls={p.id}
              aria-selected={p.id === vybrany}
              tabIndex={p.id === vybrany ? 0 : -1}
              onClick={(e) => klik(e, i)}
              onKeyDown={(e) => klaves(e, i)}
              className={`${VOLBA} ${p.id === vybrany ? VOLBA_ANO : VOLBA_NIE}`}
            >
              {p.volba}
            </a>
          ))}
        </div>
        {/* Bez JavaScriptu sa karty nedajú prepínať, preto sa ukážu všetky. */}
        <noscript><style>{'.dp [role=tabpanel]{display:grid!important;margin-bottom:4rem}'}</style></noscript>
        {POSTUPY.map((p) => <Panel key={p.id} postup={p} vybrany={p.id === vybrany} />)}
      </div>
    </section>
  )
}

function Panel({ postup: p, vybrany }: { postup: TPostup; vybrany: boolean }) {
  return (
    <section
      role="tabpanel"
      id={p.id}
      aria-labelledby={`t-${p.id}`}
      className={`${vybrany ? 'grid' : 'hidden'} scroll-mt-6 gap-8 lg:grid-cols-[.8fr_1.2fr] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-10`}
    >
      <div>
        <h3>{pevne(p.nadpis)}</h3>
        <p className="rukou mt-[1.1rem] origin-left -rotate-2 text-[1.75rem] text-fialova">stihnite to <span className="zakruzkovane">{pevne(p.termin)}</span></p>
      </div>
      <ol className="border-t-2 border-fialova lg:col-start-2 lg:row-[1/3]">
        {p.kroky.map((k, i) => (
          <li key={k.nadpis} className="grid grid-cols-[3.25rem_1fr] gap-2 border-b border-dashed border-prerus py-[1.4rem]">
            <span aria-hidden="true" className="font-ruka text-[3.2rem]/[.75] font-bold text-ruzova">{i + 1}</span>
            <div>
              <h4>{pevne(k.nadpis)}</h4>
              <p className="mt-[.35rem] text-popis">{pevne(k.text)}</p>
              {k.subory && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {k.subory.map((s) => <Stiahnut key={s.adresa} subor={s} napis={s.nazov} />)}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="self-start rounded-[.9rem] bg-bleda p-6">
        <h4>Dobré vedieť</h4>
        <ul className="mt-3 grid gap-3">
          {p.dobreVediet.map((veta) => (
            <li key={veta} className="relative pl-5 text-base/normal text-popis before:absolute before:top-[.55em] before:left-0 before:size-2 before:rounded-full before:bg-ruzova">{pevne(veta)}</li>
          ))}
        </ul>
        <p className="mt-5"><a href="#tlaciva" className="podciarknute font-nadpis font-bold">Všetky tlačivá na jednom mieste</a></p>
      </div>
    </section>
  )
}
