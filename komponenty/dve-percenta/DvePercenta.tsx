import type { ReactNode } from 'react'
import { Kalkulacka } from './Kalkulacka'
import { Kopirovat } from './Kopirovat'
import { ORGANIZACIA, OTAZKY } from './obsah'
import { Postup } from './Postup'
import { Tlaciva } from './Tlaciva'
import { Trhlina } from './Trhlina'
import { pevne } from './typografia'
import { Ustrizok } from './Ustrizok'

const SIRKA = 'mx-auto max-w-[70rem] px-5 md:px-8'
const UVODNY_TEXT = 'max-w-[34rem] text-[1.15rem] text-popis'
const ODKAZ = 'podciarknute font-nadpis font-bold hover:decoration-fialova'
const TLACIDLO = 'inline-flex items-center justify-center rounded-[.6rem] border-2 border-fialova px-6 py-[.9rem] text-center font-nadpis text-base/[1.2] font-extrabold no-underline duration-150'
const TLACIDLO_PLNE = `${TLACIDLO} bg-fialova text-white shadow-[4px_4px_0_var(--color-jemna)] transition-[translate,box-shadow] hover:-translate-px hover:shadow-[6px_6px_0_var(--color-jemna)] active:translate-0.5 active:shadow-[1px_1px_0_var(--color-jemna)]`
const TLACIDLO_OBRYS = `${TLACIDLO} bg-white text-fialova transition-colors hover:bg-fialova hover:text-white`

/** Obsah podstránky 2 % z dane. Hlavičku a pätičku dopĺňa komponent Web. */
export function DvePercenta() {
  return (
    <>
      <Uvod />
      <Tlaciva />
      <Preco />
      <Postup />
      <Vypocet />
      <Poradne />
      <Otazky />
      <Zaver />
    </>
  )
}

function Uvod() {
  return (
    <header className="papier flow-root pt-12 lg:pt-18">
      <div className={`${SIRKA} grid items-center gap-12 pb-6 lg:grid-cols-[1.1fr_.9fr] lg:gap-14`}>
        <div>
          <p className="rukou mb-4 origin-left -rotate-2 text-[clamp(1.7rem,4vw,2.3rem)] text-[#b04f88]">Pomoc, ktorá vás nestojí nič navyše</p>
          <h1>Venujte <span className="zakruzkovane mx-[.08em]">2&nbsp;%</span> z&nbsp;dane ľuďom s&nbsp;rakovinou</h1>
          <p className={`${UVODNY_TEXT} mt-6`}>Stačí vyplniť pár riadkov v&nbsp;tlačive. Ukážeme vám presne ktoré, či ste zamestnanec, podnikáte alebo máte firmu.</p>
          <div className="mt-[1.8rem] flex flex-wrap items-center gap-x-5 gap-y-3">
            <a href="#tlaciva" className={TLACIDLO_PLNE}>Stiahnuť tlačivá</a>
            <a href="#postup" className="px-[.4rem] py-[.9rem] font-nadpis text-base/[1.2] font-extrabold underline decoration-2 underline-offset-4">Ukázať postup</a>
          </div>
        </div>
        <Listok />
      </div>
      <Trhlina tvar="uvod" farba="biela" className="-mb-[3px]" />
    </header>
  )
}

const DIEL = 'px-[1.9rem] text-white max-sm:px-[1.4rem]'
const DIEL_NADPIS = 'text-[1.1rem] font-bold tracking-normal text-white'
const DIEL_UDAJ = 'mt-2 font-nadpis leading-none font-black tracking-[-.03em] whitespace-nowrap'

function Listok() {
  const { ico, nazov, register } = ORGANIZACIA
  return (
    <div className="mx-auto w-full max-w-[29rem]">
      <p className="rukou mr-2 mb-2 -rotate-2 text-right text-[1.65rem] text-fialova">
        tieto dva údaje budete potrebovať{' '}
        <svg className="inline h-[2.4rem] w-8 fill-none stroke-fialova align-[-1.5rem]" viewBox="0 0 50 60" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 6 C 30 10, 40 28, 34 52 M34 52 L 24 42 M34 52 L 43 40" />
        </svg>
      </p>
      <section aria-label="Údaje do tlačiva" className="drop-shadow-[0_18px_18px_rgba(62,23,72,.22)] motion-safe:animate-dopad">
        <div className={`${DIEL} perforacia-dole rounded-t-[.9rem] bg-fialova pt-7 pb-8`}>
          <h2 className={DIEL_NADPIS}>IČO</h2>
          <p className={`${DIEL_UDAJ} mb-[1.3rem] text-[clamp(2.6rem,13vw,4.1rem)] tabular-nums`}>
            {/* Medzery sú len vizuálne, aby sa pri označení myšou skopírovalo číslo bez nich. */}
            {ico.match(/\d{2,3}(?=(?:\d{3})*$)/g)?.map((cast) => <span key={cast} className="not-first:ml-[.2em]">{cast}</span>)}
          </p>
          <Kopirovat text={ico} napis="Skopírovať IČO" />
        </div>
        <div className={`${DIEL} perforacia-hore origin-top-left translate-y-[.3rem] rotate-2 rounded-b-[.9rem] bg-ruzova pt-[1.6rem] pb-7`}>
          <h2 className={DIEL_NADPIS}>Názov</h2>
          <p className={`${DIEL_UDAJ} mb-[1.2rem] text-[clamp(2rem,9.2vw,3.2rem)]`}>{nazov}</p>
          <Kopirovat text={nazov} napis="Skopírovať názov" />
        </div>
      </section>
      <p className="mt-[1.6rem] pl-[1.9rem] text-base/[1.55] text-popis max-sm:pl-0">
        Občianske združenie, Cukrová 14, 811&nbsp;01 Bratislava.<br />
        <a href={register} target="_blank" rel="noopener" className="podciarknute">Overiť v&nbsp;notárskom registri</a>
      </p>
    </div>
  )
}

function Preco() {
  const riadok = 'border-b border-white/25 py-4 text-[#eadcef]'
  return (
    <section className="bg-tmava text-white">
      <Trhlina tvar="zaver" farba="fialovaZBielej" className="-mb-[3px]" />
      <div className={`${SIRKA} grid gap-10 pt-10 lg:pt-12 lg:grid-cols-[1.2fr_1fr] lg:gap-20`}>
        <div>
          <h2 className="leading-[1.15] text-white">Z&nbsp;každých 50&nbsp;€ dane môže 1&nbsp;€ pomôcť pacientom.</h2>
          <Ustrizok />
          <p className="rukou mt-[1.4rem] max-w-[29rem] -rotate-2 text-right text-[1.7rem] text-jemna">
            o tomto kúsku rozhodujete vy{' '}
            <svg className="inline h-8 w-[2.4rem] fill-none stroke-jemna align-[.5rem]" viewBox="0 0 60 50" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 44 C 22 42, 42 30, 52 8 M52 8 L 40 14 M52 8 L 55 21" />
            </svg>
          </p>
        </div>
        <div>
          <p className="text-[1.15rem]">Daň zaplatíte tak či tak. Ak jej podiel nikomu nevenujete, ostane štátu. Ak ho venujete nám, použijeme ho na:</p>
          <ul className="mt-5 border-t border-white/25">
            <li className={riadok}><strong className="text-white">pacientske poradne</strong>, kde radia ľudia, ktorí si rakovinou sami prešli,</li>
            <li className={riadok}><strong className="text-white">prevenciu</strong> a&nbsp;osvetu po celom Slovensku,</li>
            <li className={riadok}><strong className="text-white">ochranu práv</strong> pacientov a&nbsp;psychosociálnu pomoc pre nich aj ich rodiny.</li>
          </ul>
        </div>
      </div>
      <Trhlina tvar="preco" farba="biela" className="mt-12 -mb-[3px]" />
    </section>
  )
}

function Vypocet() {
  return (
    <section id="vypocet" aria-labelledby="dp-vypocet-h" className="scroll-mt-6 bg-bleda pb-18 lg:pb-24">
      <Trhlina tvar="vypocet" farba="ruzova" />
      <div className={`${SIRKA} grid items-center gap-8 pt-10 lg:grid-cols-2 lg:gap-16`}>
        <div>
          <h2 id="dp-vypocet-h">Koľko to bude u&nbsp;vás?</h2>
          <p className={`${UVODNY_TEXT} mt-4`}>Zadajte daň, ktorú ste za rok zaplatili. Zamestnanec ju nájde v&nbsp;potvrdení od zamestnávateľa.</p>
        </div>
        <Kalkulacka />
      </div>
    </section>
  )
}

function Foto({ src, alt, popis, className }: { src: string; alt: string; popis: ReactNode; className: string }) {
  return (
    <figure className={`relative bg-white px-[.7rem] pt-[.7rem] pb-[.55rem] shadow-[0_18px_32px_-18px_rgba(62,23,72,.55),0_0_0_1px_rgba(62,23,72,.06)] ${className}`}>
      <span aria-hidden="true" className="absolute -top-[.8rem] left-1/2 z-2 -ml-11 h-[1.6rem] w-22 rotate-3 bg-jemna/78 shadow-[0_1px_2px_rgba(62,23,72,.1)]" />
      {/* Zmenšené náhľady dodáva pôvodný web, preto obyčajný <img>. */}
      <img src={src} alt={alt} loading="lazy" decoding="async" className="block aspect-3/2 h-auto w-full object-cover" />
      <figcaption className="rukou pt-2 text-center text-[1.45rem] text-fialova">{popis}</figcaption>
    </figure>
  )
}

function Poradne() {
  return (
    <section className="pt-18 pb-8 lg:pt-26 lg:pb-16">
      <div className={`${SIRKA} grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20`}>
        <div className="relative mx-auto grid w-full max-w-[34rem]">
          <Foto
            src="/media/cache/ogImage1200x630/files/2025/2025-11-13-siesta-pacientska-poradna-banska-bystrica-01.jpg"
            alt="Otvorenie pacientskej poradne NIE RAKOVINE v Banskej Bystrici"
            popis={<>poradňa v&nbsp;Banskej Bystrici</>}
            className="z-1 w-[76%] -rotate-3 max-sm:w-[88%]"
          />
          <Foto
            src="/media/cache/ogImage1200x630/files/2023/2023-08-turne-nr2023-pokracuje-12.jpg"
            alt="Muž drží brožúru NIE RAKOVINE o rakovine pľúc"
            popis="na turné po Slovensku"
            className="z-2 -mt-[.6rem] w-[56%] rotate-4 justify-self-end max-sm:mt-0 max-sm:w-[66%]"
          />
        </div>
        <div>
          <h2>Pacient pacientovi rozumie najlepšie</h2>
          <p className="mt-[1.1rem] text-popis">V&nbsp;poradniach stretnete ľudí, ktorí vedia, aké je počuť diagnózu. Vypočujú, poradia a&nbsp;pomôžu zorientovať sa v&nbsp;tom, čo príde.</p>
          <p className="mt-[1.1rem] text-popis"><a className={ODKAZ} href="/pacientske-poradne">Pozrite si naše poradne</a></p>
        </div>
      </div>
    </section>
  )
}

function Otazky() {
  return (
    <section className="py-16 lg:py-20">
      <div className={`${SIRKA} grid gap-6 lg:grid-cols-[.8fr_1.2fr] lg:gap-16`}>
        <h2>Na čo sa nás pýtate</h2>
        <div className="border-t-2 border-fialova">
          {OTAZKY.map(({ otazka, odpoved }) => (
            <details key={otazka} className="group border-b border-linka">
              <summary className="relative cursor-pointer py-[1.1rem] pr-10 font-nadpis text-[1.1rem]/[1.35] font-bold text-atrament after:absolute after:top-1/2 after:right-2 after:-mt-[.45rem] after:size-[.6rem] after:rotate-45 after:border-r-[2.5px] after:border-b-[2.5px] after:border-ruzova after:transition-transform after:duration-200 group-open:after:-mt-[.1rem] group-open:after:rotate-225 hover:text-fialova [&::-webkit-details-marker]:hidden">
                {pevne(otazka)}
              </summary>
              <p className="max-w-[38rem] pb-[1.2rem] text-popis">{pevne(odpoved)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

function Zaver() {
  const { darujme, email, iban, letak } = ORGANIZACIA
  return (
    <section className="bg-bleda pb-16">
      <Trhlina tvar="zaver" farba="ruzova" />
      <div className={`${SIRKA} grid items-center gap-8 pt-8 lg:grid-cols-[1.4fr_1fr] lg:gap-16`}>
        <div>
          <h2>Povedzte o&nbsp;tom ďalej</h2>
          <p className="mt-4">Vyveste náš leták v&nbsp;práci. A&nbsp;ak viete o&nbsp;firme, ktorú by sme mohli osloviť, napíšte nám na <a className={ODKAZ} href={`mailto:${email}`}>{email}</a>.</p>
          <p className="mt-4">Prispieť môžete aj prevodom na účet <strong className="whitespace-nowrap">{iban}</strong>.</p>
        </div>
        <div className="flex w-full max-w-88 flex-col gap-[.9rem] lg:justify-self-end">
          <a className={TLACIDLO_PLNE} href={letak} download>Stiahnuť leták</a>
          <a className={TLACIDLO_OBRYS} href={darujme} target="_blank" rel="noopener">Darovať cez Darujme.sk</a>
          <p className="rukou mt-[.2rem] mr-2 -rotate-4 text-right text-[2rem] text-fialova">ďakujeme!</p>
        </div>
      </div>
    </section>
  )
}
