import type { ReactNode } from 'react'
import type { Stranka } from '@/lib/obsah'
import { Hlavicka } from './Hlavicka'
import { Paticka } from './Paticka'
import { Skripty } from './Skripty'

// Google Tag Manager len v ostrej prevádzke, aby localhost a náhľady nekazili štatistiky.
const MERANIE = process.env.VERCEL_ENV === 'production' && /(^|\.)nierakovine\.sk$/.test(process.env.VERCEL_PROJECT_PRODUCTION_URL || '')

/** Celá stránka v poradí pôvodného webu. Meta značky, titulok a štýly presunie React do <head>.
 *  `children` nahradia prevzaté telo stránky vlastnými komponentmi. */
export function Web({ s, children }: { s: Stranka; children?: ReactNode }) {
  const { class: trieda, ...mainAtr } = s.mainAtr
  const formular = /<form[^>]*method="post"/i.test(s.main)
  return (
    <>
      <title>{s.titulok}</title>
      {s.meta.map((m, i) => <meta key={i} {...(m as object)} />)}
      {!s.samostatna && <link rel="stylesheet" href={`/css/web.css?v=${process.env.VERZIA_CSS}`} precedence="web" />}
      {s.link.map(({ crossorigin, ...l }, i) => (
        <link key={i} {...(l as object)} {...(crossorigin && { crossOrigin: 'anonymous' as const })} {...(l.rel === 'stylesheet' && { precedence: 'web' })} />
      ))}
      {s.styly.map((css, i) => <style key={i} href={`${s.cesta}-${i}`} precedence="web">{css}</style>)}
      {s.jsonld.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: j }} />)}
      <Skripty zoznam={s.skriptyHead.filter((x) => MERANIE || !x.kod?.includes('googletagmanager'))} />
      {s.samostatna
        ? <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: s.pred }} />
        : <><Hlavicka lang={s.lang} /><div className="container" dangerouslySetInnerHTML={{ __html: s.pred.replace(/^<div class="container">|<\/div>$/g, '') }} /></>}
      {children
        ? <main {...(mainAtr as object)} className={trieda as string}>{children}</main>
        : <main {...(mainAtr as object)} className={trieda as string} dangerouslySetInnerHTML={{ __html: s.main }} />}
      {s.samostatna
        ? <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: s.zaPatickou }} />
        : <Paticka lang={s.lang} />}
      <Skripty zoznam={s.skripty} />
      {formular && <script src="/js/formular-next.js" defer />}
    </>
  )
}
