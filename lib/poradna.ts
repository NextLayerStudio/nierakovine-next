import { bezDiakritiky, escape, nacitaj, type Stranka } from './obsah'

type Poradna = { otazky: { id: number; html: string; text: string }[]; filtre: Record<string, number[]>; poradcovia: Record<string, number[]> }
export type Parametre = Record<string, string | string[] | undefined>
const FILTRE = ['kategoria', 'diagnoza', 'poradca'] as const
const jeden = (p: Parametre, k: string) => String((Array.isArray(p[k]) ? p[k][0] : p[k]) ?? '').trim()

export function otazky(p: Parametre) {
  const d = nacitaj<Poradna>('poradna')
  let von = d.otazky
  for (const k of FILTRE) if (jeden(p, k)) { const ids = new Set(d.filtre[`${k}=${jeden(p, k)}`]); von = von.filter((o) => ids.has(o.id)) }
  const q = bezDiakritiky(jeden(p, 'hladat'))
  return q ? von.filter((o) => bezDiakritiky(o.text).includes(q)) : von
}

export function davka(p: Parametre) {
  const limit = Math.max(1, Math.min(50, parseInt(jeden(p, 'limit')) || 10)), od = Math.max(0, parseInt(jeden(p, 'offset')) || 0)
  const vsetky = otazky(p), cast = vsetky.slice(od, od + limit)
  return { html: cast.map((o) => o.html).join(''), count: cast.length, hasMore: vsetky.length > od + limit }
}

/** Stránka poradne so zapnutým filtrom: rovnaké HTML, aké pre filter vykresľuje pôvodná šablóna. */
export function sFiltrom(s: Stranka, p: Parametre): Stranka {
  const aktivne = ['hladat', ...FILTRE].filter((k) => jeden(p, k))
  if (!aktivne.length) return s
  const d = nacitaj<Poradna>('poradna'), pocet = otazky(p).length, prva = davka({ ...p, limit: '10', offset: '0' })
  let h = s.main
  const vymen = (co: RegExp, za: string | ((...m: string[]) => string)) => { h = h.replace(co, typeof za === 'string' ? () => za : za) }

  // poradcovia len pre zvolenú tému a diagnózu
  let ids: number[] | null = null
  for (const k of ['kategoria', 'diagnoza']) if (jeden(p, k)) { const n = d.poradcovia[`${k}=${jeden(p, k)}`] ?? []; ids = ids ? ids.filter((i) => n.includes(i)) : n }
  if (ids) {
    const povolene = ids
    vymen(/<li class="opAdvisor(?: [^"]*)?"[\s\S]*?<\/article>\s*<\/li>/g, (li) => { const m = li.match(/komu=(\d+)/); return !m || povolene.includes(+m[1]) ? li : '' })
    const vSkupine = (g: string) => (h.match(new RegExp(`<li class="opAdvisor[^>]*data-group="${g}"`, 'g')) ?? []).length
    vymen(/(data-group-filter="(\d*)"[\s\S]*?opTeamChips__count">)\d+/g, (_, pred, g) => pred + (g ? vSkupine(g) : povolene.length))
  }
  if (ids && !ids.length) vymen(/<div class="opTeamChips"[\s\S]*?(?=<\/div>\s*<\/section>\s*<section class="opAsk")/, '<p class="opEmpty">Nenašli sa žiadni poradcovia zodpovedajúci zadaným kritériám.</p>')
  vymen(/<li class="opTrust__item">Už sme zodpovedali[\s\S]*?<\/li>/, '')
  vymen(/(<div class="opTeam__dots"[^>]*><\/div>\s*<\/div>)/, (m) => m + '<p class="opTeam__note">Zobrazujeme poradcov pre zvolenú tému alebo diagnózu. <a href="' + s.cesta + '#poradcovia">Zobraziť všetkých</a></p>')
  vymen(/<p class="opArchive__count">[\s\S]*?<\/p>/, pocet ? `<p class="opArchive__count">${pocet} zverejnených otázok a odpovedí</p>` : '')
  vymen(/(v archíve ich máme\s*)\d+/, (_, pred) => pred + pocet)
  if (!pocet) vymen(/<p class="opAsk__more">[\s\S]*?<\/p>/, '')

  // formulár filtra: otvorený, s vyplnenými hodnotami
  vymen(/<details class="opArchive__filter" id="hladanie"/, (m) => m + ' open')
  vymen(/(<span class="opArchive__filterLabel">[^<]*<\/span>)/, (m) => m + '<span class="opArchive__filterBadge">filter je zapnutý</span>')
  vymen(/(id="opHladat"[^>]*value=")[^"]*/, (_, pred) => pred + escape(jeden(p, 'hladat')))
  for (const k of FILTRE) if (jeden(p, k)) vymen(new RegExp(`(<select id="op${k[0].toUpperCase()}${k.slice(1)}"[\\s\\S]*?</select>)`), (sel) => sel.replace(`value="${escape(jeden(p, k))}"`, (m) => m + ' selected'))
  vymen(/(<button type="submit" class="opFilter__submit">[^<]*<\/button>)/, (m) => m + '<a class="opFilter__reset" href="' + s.cesta + '#otazky">Zrušiť filter</a>')

  const adresaFiltra = new URLSearchParams(aktivne.map((k) => [k, jeden(p, k)]).sort())
  vymen(/(<form name="question_form"[^>]*action=")[^"]*/, (_, pred) => `${pred}${s.cesta}?${escape(adresaFiltra.toString().replace(/\+/g, '%20'))}#formular`)

  // výsledky
  const dotaz = new URLSearchParams([...aktivne.map((k) => [k, jeden(p, k)]), ['limit', '10']])
  const tlacidlo = (h.match(/<div class="opMoreWrap"[\s\S]*?<\/div>/)?.[0] ?? '').replace(/data-endpoint="[^"]*"/, () => `data-endpoint="/api/online-poradna/otazky?${escape(dotaz.toString())}"`)
  vymen(/<ul class="opArchive__list"[\s\S]*?(?=<\/div>\s*<\/section>\s*<\/main>)/, pocet
    ? `<ul class="opArchive__list" id="opQuestionsList">${prva.html}</ul>${prva.hasMore ? tlacidlo : ''}`
    : '<p class="opEmpty">Nenašli sa žiadne otázky zodpovedajúce zadaným kritériám.</p>')
  return { ...s, main: h }
}
