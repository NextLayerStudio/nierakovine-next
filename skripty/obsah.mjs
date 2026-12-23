// Stiahne verejný obsah webu a uloží ho do obsah/ (stránky, spoločné časti, výpisy, vyhľadávanie).
// Použitie: npm run obsah            → zo živého webu
//           ZDROJ=http://... npm run obsah
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rm, rename } from 'node:fs/promises'

const ZDROJ = (process.env.ZDROJ || 'https://nierakovine.sk').replace(/\/$/, '')
const NARAZ = 4
const CIEL = new URL('../obsah/', import.meta.url).pathname
const PUBLIC = new URL('../public/', import.meta.url).pathname
const TMP = CIEL.replace(/\/$/, '') + '.nove/'

const spi = (ms) => new Promise((r) => setTimeout(r, ms))
async function stiahni(cesta, pokus = 0) {
  try {
    const r = await fetch(ZDROJ + cesta, { redirect: 'manual', signal: AbortSignal.timeout(40000) })
    if (r.status >= 500) throw new Error('HTTP ' + r.status)
    return { stav: r.status, kam: r.headers.get('location'), typ: r.headers.get('content-type') || '', disp: r.headers.get('content-disposition'), telo: await r.text() }
  } catch (e) {
    if (pokus >= 3) throw new Error(`${cesta}: ${e.message}`)
    await spi(1500 * (pokus + 1))
    return stiahni(cesta, pokus + 1)
  }
}
// Výrez textu drží vo V8 v pamäti celú stránku (700 kB); kópia cez JSON ho odpojí.
const odpoj = (x) => JSON.parse(JSON.stringify(x))
/** Kľúče v zozname sú dekódované adresy; späť na adresu pre fetch. */
export const adresa = (c) => c.split('/').map(encodeURIComponent).join('/')
const json = async (c) => JSON.parse((await stiahni(c)).telo)

// ── úpravy HTML ─────────────────────────────────────────────────────────────
const dekoduj = (s) => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => {
  const z = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }[e.toLowerCase()]
  return z ?? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1))
})
export function uprav(html) {
  // vlastná doména → relatívna adresa, len v atribútoch, ktoré prehliadač načítava alebo otvára
  html = html.replace(/\s(?:src|srcset|href|poster|action)="[^"]*"/g, (a) => a.replace(/https?:\/\/(?:www\.)?nierakovine\.sk(?=[/"])/g, (m, i) => (a[i + m.length] === '"' ? '/' : '')))
  html = html.replace(/menu-\d+-(\d+)/g, 'menu-$1') // náhodné ID podmenu
  // odsadenie zo šablón medzi značkami (tvorí väčšinu veľkosti); pre/textarea/script nechať
  return html.split(/(<(pre|textarea|script|style)\b[\s\S]*?<\/\2>)/).filter((_, i) => i % 3 !== 2)
    .map((c, i) => (i % 2 ? c : c.replace(/>\s*\n\s*</g, '>\n<'))).join('')
}
const atributy = (s) => Object.fromEntries([...s.matchAll(/([a-zA-Z:-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] === undefined ? true : dekoduj(m[2])]))
/** Vnútro prvého <div id="…"> s vyváženými značkami + index za ním. */
function div(html, id) {
  const z = html.search(new RegExp(`<div[^>]*id="${id}"`))
  if (z < 0) return null
  const re = /<(\/?)div\b[^>]*>/g
  re.lastIndex = z
  let h = 0, m, zac
  while ((m = re.exec(html))) {
    if (!h) zac = re.lastIndex
    h += m[1] ? -1 : 1
    if (!h) return { vnutro: html.slice(zac, m.index), koniec: re.lastIndex }
  }
}
const otlacok = (s) => createHash('sha1').update(s).digest('hex').slice(0, 16)
// Text pre vyhľadávanie podľa rovnakých pravidiel, ako ho indexuje pôvodný web (IndexContentCommand).
const BLOKY = /<\/?(?:p|div|br|hr|li|ul|ol|dl|dt|dd|h[1-6]|section|article|aside|header|footer|main|nav|figure|figcaption|blockquote|table|thead|tbody|tfoot|tr|td|th|form|label|fieldset|legend|option|address|pre)\b[^>]*>/gi
const text = (html) => dekoduj(html.replace(BLOKY, ' ').replace(/<[^>]+>/g, '')).replace(/[\s\u00a0\u200b\ufeff]+/g, ' ').trim()
const PRAZDNE = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i
/** Vynechá navigáciu, bočný panel, skryté prvky a skripty. */
function bezMenu(html) {
  html = html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '')
  let von = '', od = 0, preskoc = null, hlbka = 0
  for (const m of html.matchAll(/<(\/?)([a-z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const [cela, koniec, znacka, atr] = m
    if (preskoc) {
      if (znacka.toLowerCase() !== preskoc || atr.endsWith('/')) continue
      hlbka += koniec ? -1 : 1
      if (!hlbka) { preskoc = null; od = m.index + cela.length }
    } else if (!koniec && (/^(nav|header|footer|aside)$/i.test(znacka) || /\srole="(navigation|banner|contentinfo)"|\shidden(?=[\s=/]|$)|\saria-hidden="true"/.test(atr.replace(/(?<!role|aria-hidden)="[^"]*"/g, '')))) {
      von += html.slice(od, m.index)
      if (PRAZDNE.test(znacka) || atr.endsWith('/')) od = m.index + cela.length
      else { preskoc = znacka.toLowerCase(); hlbka = 1 }
    }
  }
  return preskoc ? von : von + html.slice(od)
}
/** V čom hľadá filter poradne (SearchTextBuilder): otázka, odpovede, diagnóza, témy, kto sa pýta a mená poradcov. */
export const textOtazky = (html) => text(html
  .replace(/<footer[\s\S]*$/, '')
  .replace(/<p class="(?:opQuestion__label|opAnswer__label)">[\s\S]*?<\/p>|<span class="opAnswer__role">[\s\S]*?<\/span>/g, ' ')
  .replace(/<p class="opQuestion__meta">([\s\S]*?)<\/p>/g, (_, m) => text(m).split('·').slice(1).filter((x) => !/^\s*(\d+ rok\S*|Muž|Žena)\s*$/.test(x)).join(' ')))
export function zaznamHladania(c, s) {
  const zaklad = { lang: s.lang, url: encodeURI(c).replace(/\?/g, '%3F'), titulok: s.titulok.split(/\s+\|\s+/)[0].replace(/<[^>]+>/g, '') }
  if (c.startsWith('/online-poradna/otazka/')) {
    const o = JSON.parse(s.jsonld[0]).mainEntity // čistý text otázky a odpovedí
    return { ...zaklad, typ: 'poradna', titulok: o.name, text: text([o, ...[o.acceptedAnswer ?? []].flat(), ...[o.suggestedAnswer ?? []].flat()].map((x) => x.text).join(' ')) }
  }
  const telo = /^\/a\//.test(c) && div(s.main, 'rzArticleBodyContent')
  return { ...zaklad, typ: /^\/(en\/)?a\//.test(c) ? 'article' : 'route', text: text(telo ? `${s.meta.find((m) => m.name === 'description')?.content ?? ''} ${telo.vnutro}` : bezMenu(s.main)) }
}

export const spolocne = { css: '', hlavicka: {}, paticka: {}, skripty: {} }
const odchylky = []
function spolocna(skupina, lang, kod, cesta) {
  const v = (spolocne[skupina][lang] ??= odpoj(kod))
  if (JSON.stringify(v) !== JSON.stringify(kod)) odchylky.push(`${skupina} ${cesta}`)
}
export function rozober(cesta, html) {
  const lang = html.match(/<html[^>]*lang="([^"]*)"/)?.[1] || 'sk'
  const iBody = html.indexOf('<body'), iMain = html.indexOf('<main', iBody), iKon = html.lastIndexOf('</main>')
  if (iBody < 0 || iMain < 0) throw new Error('bez <main>')
  const head = html.slice(0, iBody)
  const s = { cesta, lang, titulok: dekoduj(head.match(/<title>([\s\S]*?)<\/title>/)?.[1].trim() || ''), meta: [], link: [], jsonld: [], styly: [] }
  for (const m of head.matchAll(/<meta\s((?:[^>"]|"[^"]*")*?)\/?>/g)) {
    const a = atributy(m[1])
    if (a['http-equiv'] || a.name === 'viewport' || a.charset) continue
    // niektoré titulky majú na pôvodnom webe neošetrené úvodzovky; zvyšky za nimi sú smeti
    if (a.content && a.content !== true) s.meta.push(Object.fromEntries(Object.entries(a).filter(([, v]) => v !== true)))
  }
  for (const m of head.matchAll(/<link\s([^>]*?)\/?>/g)) s.link.push(atributy(m[1]))
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) if (m.index < iBody) s.jsonld.push(m[1].trim())
  s.skriptyHead = [...head.matchAll(/<script(?![^>]*ld\+json)([^>]*)>([\s\S]*?)<\/script>/g)].map((m) => ({ ...atributy(m[1]), ...(m[2].trim() && { kod: m[2] }) }))
  const styly = [...head.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).filter((x) => x.trim())
  const telo = uprav(html.slice(iBody, iMain))
  const top = div(telo, 'topArea'), menu = div(telo, 'menuArea')
  s.samostatna = !menu // GivingTuesday má vlastný vzhľad bez hlavičky a CSS webu
  if (!s.samostatna) {
    const css = styly.shift()
    if (css === undefined) ; // Next.js web má CSS v súbore
    else if (!spolocne.css) spolocne.css = odpoj(css)
    else if (spolocne.css !== css) odchylky.push('css ' + cesta)
    spolocna('hlavicka', lang, { top: top?.vnutro ?? '', menu: menu.vnutro }, cesta)
    s.pred = telo.slice(menu.koniec).trim()
  } else s.pred = telo.replace(/^<body[^>]*>/, '').trim()
  s.styly = styly
  const main = html.slice(iMain, iKon)
  s.mainAtr = atributy(main.match(/^<main([^>]*)>/)[1])
  s.main = uprav(main.replace(/^<main[^>]*>/, ''))
  let chvost = html.slice(iKon + 7).replace(/<\/body>[\s\S]*$/, '')
  const f = chvost.match(/<footer[^>]*class="siteFooter[^>]*>([\s\S]*?)<\/footer>/)
  if (f) {
    spolocna('paticka', lang, uprav(f[1]), cesta)
    s.predPatickou = uprav(chvost.slice(0, f.index)).trim()
    chvost = chvost.slice(f.index + f[0].length)
  }
  s.skripty = [...chvost.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].map((m) => {
    const a = atributy(m[1])
    if (!m[2].trim()) return a
    if (m[2].length < 200 && !m[2].includes('scI18n')) return { ...a, kod: m[2] }
    const i = otlacok(m[2])
    spolocne.skripty[i] ??= odpoj(m[2])
    return { ...a, spolocny: i }
  })
  s.zaPatickou = uprav(chvost.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')).trim()
  return s
}

// ── zber ────────────────────────────────────────────────────────────────────
// /en/online-poradna/otazka/* sú slovenské stránky s inými odkazmi, skladá ich lib/obsah.ts
const NEZBIERAT = /^\/(admin|api|assets|files|media|js|css|design|images|fonts|sn|turne|banners|data|bundles|gt|hpv|kosik|login|logout|predplatne|en\/online-poradna\/otazka)(\/|$)|\/ics\/|\.(pdf|jpe?g|png|webp|gif|zip|mp4|docx?|xlsx?|ico|xml)$|\/undefined/i
async function zber() {
  // POKRACUJ=1: otázky poradne stiahnuté pred prerušením sa neťahajú znova (spoločné skripty doplní prvá čerstvá)
  const pokracuj = !!process.env.POKRACUJ
  if (!pokracuj) await rm(TMP, { recursive: true, force: true })
  await mkdir(TMP + 'stranky', { recursive: true })
  const fronta = [], videne = new Set(), zoznam = {}, chyby = [], presmerovania = {}, hladanie = [], ics = new Set()
  const pridaj = (u) => {
    u = dekoduj(u).split('#')[0]
    if (u.startsWith(ZDROJ)) u = u.slice(ZDROJ.length) || '/'
    u = u.replace(/^https?:\/\/(www\.)?nierakovine\.sk/, '') || '/'
    if (!u.startsWith('/') || u.startsWith('//')) return
    if (u.includes('?') || NEZBIERAT.test(u)) return
    try { u = decodeURIComponent(u) } catch {}
    if (u.length > 1) u = u.replace(/\/$/, '')
    if (!videne.has(u)) { u = odpoj(u); videne.add(u); fronta.push(u) }
  }
  const sitemap = (await stiahni('/sitemap.xml')).telo
  for (const m of sitemap.matchAll(/<loc>([^<]+)/g)) pridaj(m[1])
  // verejné stránky, ktoré v sitemap chýbajú a nikto na ne neodkazuje
  for (const u of ['/givingtuesday', '/a/-316', '/a/-321', '/a/-325', '/en/a/-316', '/en/a/-321', '/en/a/-325']) pridaj(u)
  const zapis = (c, s, subor) => {
    zoznam[c] = subor
    for (const m of (s.main + s.pred).matchAll(/href="([^"]+)"/g)) pridaj(m[1])
    if (!BEZ_HLADANIA.test(c)) hladanie.push(odpoj(zaznamHladania(c, s)))
  }
  const BEZ_HLADANIA = /^\/(stuzka|givingtuesday|hpvakademia|hladat|en\/search)(\/|$)/ // neindexuje ich ani pôvodný web
  const OTAZKA = /^\/online-poradna\/otazka\//
  let hotovo = 0
  const robotnik = async () => {
    for (;;) {
      const c = fronta.shift()
      if (c === undefined) { if (bezi) { await spi(200); continue } return }
      bezi++
      try {
        const subor = otlacok(c)
        const hotova = pokracuj && OTAZKA.test(c) && await readFile(`${TMP}stranky/${subor}.json`, 'utf8').then(JSON.parse).catch(() => null)
        if (hotova && hotova.skripty.every((x) => !x.spolocny || spolocne.skripty[x.spolocny])) zapis(c, hotova, subor)
        else {
          const r = await stiahni(adresa(c))
          if (r.stav >= 300 && r.stav < 400) { presmerovania[c] = r.kam; pridaj(r.kam) }
          else if (r.stav !== 200) chyby.push(`${r.stav} ${c}`)
          else if (r.typ.includes('html')) {
            const s = rozober(c, r.telo)
            await writeFile(`${TMP}stranky/${subor}.json`, JSON.stringify(s))
            zapis(c, s, subor)
            const udalosti = r.telo.match(/id="kalData">([\s\S]*?)<\/script>/)
            if (udalosti) for (const p of JSON.parse(udalosti[1]).podujatia) ics.add(`${c}/ics/${p.i}`)
            if (c === '/' || c === '/en') for (const m of r.telo.matchAll(/href="([^"]+)"/g)) pridaj(m[1])
          }
        }
        if (++hotovo % 100 === 0) console.log(`${hotovo} hotových, ${fronta.length} čaká`)
      } catch (e) { chyby.push(`${c}: ${e.message}`) }
      bezi--
    }
  }
  let bezi = 0
  await Promise.all(Array.from({ length: NARAZ }, robotnik))

  // karty článkov pre „ďalšie články“ (koncový bod je jeden pre oba jazyky)
  const clanky = []
  for (let o = 0, viac = true; viac; ) {
    const d = await json(`/api/dalsie-clanky?offset=${o}&limit=12`)
    clanky.push(...uprav(d.html).split(/(?<=<\/article>)\s*(?=<a name=|$)/).filter((x) => x.trim()))
    o += d.count; viac = d.hasMore && d.count > 0
  }
  // online poradňa: karty otázok + ku ktorým filtrom patria
  const davky = async (filter) => {
    const von = []
    for (let o = 0, viac = true; viac; ) {
      const d = await json(`/api/online-poradna/otazky?limit=50&offset=${o}${filter}`)
      von.push(...uprav(d.html).split(/(?=<li class="opQuestion")/).filter((x) => x.includes('opQuestion')))
      o += d.count; viac = d.hasMore && d.count > 0
    }
    return von
  }
  const idOtazky = (h) => +h.match(/id="otazka-(\d+)"/)[1]
  const poradna = { otazky: (await davky('')).map((html) => ({ id: idOtazky(html), html, text: textOtazky(html) })), filtre: {}, poradcovia: {} }
  const hlavna = (await stiahni('/online-poradna')).telo
  for (const [param, id] of [['kategoria', 'opKategoria'], ['diagnoza', 'opDiagnoza'], ['poradca', 'opPoradca']]) {
    const sel = hlavna.match(new RegExp(`<select id="${id}"[\\s\\S]*?</select>`))[0]
    for (const m of sel.matchAll(/value="([^"]+)"/g)) {
      const k = `${param}=${m[1]}`
      poradna.filtre[k] = (await davky('&' + k)).map(idOtazky)
      if (param !== 'poradca') {
        const h = (await stiahni('/online-poradna?' + k)).telo
        poradna.poradcovia[k] = [...new Set([...h.matchAll(/komu=(\d+)/g)].map((x) => +x[1]))]
      }
    }
  }
  const kalendar = {}
  for (const u of ics) { const r = await stiahni(u); if (r.stav === 200) kalendar[u] = { disp: r.disp, telo: r.telo } }
  const nenajdene = await stiahni('/stranka-ktora-neexistuje-404')
  await writeFile(TMP + '404.json', JSON.stringify(rozober('/404', nenajdene.telo)))
  const hl = await stiahni('/hladat?q=a'), hlEn = await stiahni('/en/search?q=a')
  await writeFile(TMP + 'hladat.json', JSON.stringify({ sk: rozober('/hladat', hl.telo), en: rozober('/en/search', hlEn.telo) }))

  if (Object.keys(zoznam).length < 500) throw new Error('Podozrivo málo stránok, starý obsah nechávam. ' + chyby.slice(0, 5).join(' | '))
  for (const [m, d] of Object.entries({ zoznam, spolocne, clanky, poradna, kalendar, hladanie })) await writeFile(`${TMP}${m}.json`, JSON.stringify(d))
  await writeFile(PUBLIC + 'sitemap.xml', sitemap)
  for (const f of ['llms.txt', 'robots.txt']) await writeFile(PUBLIC + f, (await stiahni('/' + f)).telo)
  await writeFile(TMP + 'sprava.txt', `${new Date().toISOString()} ${ZDROJ}\nstránok ${Object.keys(zoznam).length}, článkov ${clanky.length}, otázok ${poradna.otazky.length}\n\nchyby:\n${chyby.join('\n')}\n\npresmerovania:\n${Object.entries(presmerovania).map((x) => x.join(' → ')).join('\n')}\n\nodchýlky spoločných častí:\n${odchylky.join('\n')}\n`)
  await writeFile(PUBLIC + 'css/web.css', spolocne.css)
  await rm(CIEL, { recursive: true, force: true })
  await rename(TMP, CIEL)
  console.log('HOTOVO', Object.keys(zoznam).length, 'stránok, chýb', chyby.length, 'odchýlok', odchylky.length)
}
if (process.argv[1] === new URL(import.meta.url).pathname) await zber()
