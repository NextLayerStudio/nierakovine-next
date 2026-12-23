// Porovná stránky Next.js webu s originálom: hlavička, obsah, pätička, titulok, meta a poradie skriptov.
// Použitie: npm test [počet náhodných stránok]   (web musí bežať na WEB, predvolene localhost:3010)
import { readFileSync } from 'node:fs'
import { adresa, rozober, spolocne } from './obsah.mjs'

const WEB = process.env.WEB || 'http://localhost:3010', ORIGINAL = process.env.ZDROJ || 'https://nierakovine.sk'
const pocet = +process.argv[2] || 60
const vsetky = Object.keys(JSON.parse(readFileSync(new URL('../obsah/zoznam.json', import.meta.url))))
const typy = Map.groupBy(vsetky, (c) => c.replace(/^\/en/, '').split('/')[1] || 'home')
const vyber = new Set([...typy.values()].map((x) => x[0]))                       // z každého typu aspoň jedna
while (vyber.size < Math.min(pocet, vsetky.length)) vyber.add(vsetky[Math.floor(Math.random() * vsetky.length)])

// premenlivé časti: bezpečnostné tokeny a čas načítania formulára
const cisty = (h) => h.replace(/(name="(?:_fg|_token|[^"]*\[_token\])"[^>]*value=")[^"]*/g, '$1').replace(/\?v?=?\d{8,}/g, '').replace(/\s+/g, ' ')
const casti = (cesta, html) => {
  spolocne.skripty = {}; spolocne.css = ''; spolocne.hlavicka = {}; spolocne.paticka = {}
  const s = rozober(cesta, html)
  return {
    titulok: s.titulok, main: cisty(s.main), samostatna: s.samostatna, za: s.samostatna ? cisty(s.zaPatickou).replace(/<!--[\s\S]*?-->/g, '').replace(/<\/?div[^>]*>/g, '').replace(/\s+/g, '') : '',
    hlavicka: cisty(JSON.stringify(spolocne.hlavicka)), paticka: cisty(JSON.stringify(spolocne.paticka)),
    meta: s.meta.map((m) => JSON.stringify(Object.entries(m).sort())).sort().join(),
    vlozene: s.skripty.map((x) => x.kod ?? spolocne.skripty[x.spolocny] ?? '').filter((k) => k && !/__next|TURBOPACK|\$RC|requestAnimationFrame\(function\(\)\{\$RT/.test(k)).map((k) => cisty(k).trim()).join('\n'),
    skripty: s.skripty.filter((x) => !/_next|formular-next/.test(x.src || '') && !(x.kod || '').includes('__next')).filter((x) => x.src).map((x) => x.src.split('?')[0] + (x.defer !== undefined ? ' defer' : '')).join(),
  }
}
let ok = 0; const zle = [], fronta = [...vyber]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let c; (c = fronta.shift()); ) {
    const [a, b] = await Promise.all([ORIGINAL, WEB].map(async (w) => { const r = await fetch(w + adresa(c), { redirect: 'manual' }); return { stav: r.status, telo: await r.text() } }))
    if (a.stav !== b.stav) { zle.push(`${c}: stav ${a.stav} → ${b.stav}`); continue }
    const x = casti(c, a.telo), y = casti(c, b.telo)
    const rozdiel = Object.keys(x).filter((k) => x[k] !== y[k])
    if (!rozdiel.length) { ok++; continue }
    const k = rozdiel[0], i = [...String(x[k])].findIndex((z, j) => z !== String(y[k])[j])
    zle.push(`${c}: ${rozdiel}\n   originál: ${String(x[k]).slice(Math.max(0, i - 60), i + 120)}\n   next:     ${String(y[k]).slice(Math.max(0, i - 60), i + 120)}`)
  }
}))
console.log(`zhodných ${ok} / ${vyber.size}`); zle.forEach((z) => console.log(z)); process.exitCode = zle.length ? 1 : 0
