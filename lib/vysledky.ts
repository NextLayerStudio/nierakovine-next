import { hladaj } from './hladanie'
import { escape, nacitaj, type Stranka } from './obsah'

/** Výsledky vyhľadávania vložené do pôvodnej stránky /hladat. */
export function vysledky(q: string, lang: 'sk' | 'en'): Stranka {
  q = q.trim()
  const s = nacitaj<Record<string, Stranka>>('hladat')[lang]
  const skupiny = hladaj(q, lang, false), spolu = skupiny.reduce((n, g) => n + g.items.length, 0)
  // popisky sú slovenské aj na /en, rovnako ako na pôvodnom webe
  const pocet = spolu === 1 ? '1 výsledok' : spolu < 5 ? `${spolu} výsledky` : `${spolu} výsledkov`
  const telo = q.length < 2 ? `<p class="searchResults__hint">Zadajte aspoň 2 znaky.</p>`
    : !spolu ? `<p class="searchResults__empty">Nenašli sa žiadne výsledky.</p>`
    : `<p class="searchResults__count">${pocet}</p>` + skupiny.map((g) => `<div class="searchResults__group">
<h2 class="searchResults__groupTitle">${escape(g.label)}</h2>
<ul class="searchResults__list">${g.items.map((i) => `<li class="searchResults__item">
<a class="searchResults__link" href="${escape(i.url)}">${escape(i.title)}</a>
${i.snippet ? `<p class="searchResults__snippet">${escape(i.snippet)}</p>` : ''}
</li>`).join('\n')}</ul></div>`).join('\n')
  const main = s.main
    .replace(/(class="searchResults__input"[^>]*value=")[^"]*/, (_, pred) => pred + escape(q))
    .replace(/(<form class="searchResults__form"[\s\S]*?<\/form>)[\s\S]*?(?=<\/div>\s*<\/section>)/, (_, form) => `${form}\n${telo}\n`)
  return { ...s, main }
}
