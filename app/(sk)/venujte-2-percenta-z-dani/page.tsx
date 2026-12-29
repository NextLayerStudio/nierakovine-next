import { Caveat, Inter_Tight } from 'next/font/google'
import localFont from 'next/font/local'
import { notFound } from 'next/navigation'
import { DvePercenta } from '@/komponenty/dve-percenta/DvePercenta'
import '@/komponenty/dve-percenta/styl.css'
import { Web } from '@/komponenty/Web'
import { stranka } from '@/lib/obsah'

export const dynamic = 'force-static'

// Rovnaké písma ako HPV akadémia, podávané z nášho webu.
const telo = localFont({ src: '../../../public/fonts/HelveticaNowDisplay-Regular.woff2', weight: '400', variable: '--pismo-telo' })
const nadpis = Inter_Tight({ subsets: ['latin', 'latin-ext'], variable: '--pismo-nadpis' })
const ruka = Caveat({ subsets: ['latin', 'latin-ext'], variable: '--pismo-ruka' })

// Hlavička, pätička a meta značky ostávajú z prevzatého obsahu, telo stránky je vlastné.
export default function Page() {
  const s = stranka('/venujte-2-percenta-z-dani')
  if (!s) notFound()
  return (
    <Web s={{ ...s, main: '' }}>
      <div className={`dp ${telo.variable} ${nadpis.variable} ${ruka.variable}`}>
        <DvePercenta />
      </div>
    </Web>
  )
}
