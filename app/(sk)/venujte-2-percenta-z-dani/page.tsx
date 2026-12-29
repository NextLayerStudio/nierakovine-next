import { readFileSync } from 'node:fs'
import path from 'node:path'
import { notFound } from 'next/navigation'
import { Web } from '@/komponenty/Web'
import { stranka } from '@/lib/obsah'

// Vlastný dizajn stránky. Hlavička, pätička a meta značky ostávajú z prevzatého obsahu, mení sa len telo.
export const dynamic = 'force-static'

// Rovnaké písma ako HPV akadémia.
const PISMA = 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@700;800;900&family=Caveat:wght@600;700&display=swap'

export default function Page() {
  const s = stranka('/venujte-2-percenta-z-dani')
  if (!s) notFound()
  const main = readFileSync(path.join(process.cwd(), 'vlastne', 'dve-percenta.html'), 'utf8')
  return (
    <>
      <Web s={{ ...s, main, link: [...s.link, { rel: 'stylesheet', href: PISMA }, { rel: 'stylesheet', href: '/css/dve-percenta.css' }] }} />
      <script src="/js/dve-percenta.js" defer />
    </>
  )
}
