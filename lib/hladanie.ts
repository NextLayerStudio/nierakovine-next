import { bezDiakritiky, nacitaj } from './obsah'

type Zaznam = { typ: 'route' | 'article' | 'poradna'; lang: string; url: string; titulok: string; text: string }
type Pripraveny = Zaznam & { t: string; x: string }
export type Skupina = { label: string; items: { title: string; url: string; snippet: string }[] }

const SKUPINY = [
  { typ: 'route', label: 'Stránky', navrhy: 6 },
  { typ: 'article', label: 'Články', navrhy: 6 },
  { typ: 'poradna', label: 'Online poradňa', navrhy: 4 },
] as const

let index: Pripraveny[] | undefined
const pripravIndex = () => (index ??= nacitaj<Zaznam[]>('hladanie').map((z) => ({ ...z, t: bezDiakritiky(z.titulok), x: bezDiakritiky(z.text) })))

/** ~160-znakový úryvok okolo prvého výskytu hľadaného slova. */
function uryvok(text: string, slova: string[]) {
  const male = text.toLowerCase()
  const poz = slova.map((s) => male.indexOf(s.toLowerCase())).find((p) => p >= 0)
  if (poz === undefined) return text.slice(0, 160) + (text.length > 160 ? '…' : '')
  const od = Math.max(0, poz - 40)
  return (od > 0 ? '…' : '') + text.slice(od, od + 160).trim() + (od + 160 < text.length ? '…' : '')
}

/** Každé slovo musí byť v titulku alebo texte; zhoda celej frázy v titulku ide navrch. */
export function hladaj(q: string, lang: string, navrhy: boolean): Skupina[] {
  q = q.trim()
  if (q.length < 2) return []
  const slova = q.split(/\s+/).slice(0, 6)
  const hladane = slova.map(bezDiakritiky), fraza = bezDiakritiky(q)
  return SKUPINY.map((s) => {
    const najdene = pripravIndex().filter((z) => z.typ === s.typ && z.lang === lang && hladane.every((h) => z.t.includes(h) || z.x.includes(h)))
    najdene.sort((a, b) => +b.t.includes(fraza) - +a.t.includes(fraza))
    return {
      label: s.label,
      items: najdene.slice(0, navrhy ? s.navrhy : 50).map((z) => ({ title: z.titulok, url: z.url, snippet: uryvok(z.text, slova) })),
    }
  }).filter((s) => s.items.length)
}

export function navrhy(req: Request, lang: 'sk' | 'en') {
  const q = (new URL(req.url).searchParams.get('q') || '').trim()
  return Response.json({ q, resultsUrl: q ? `${lang === 'en' ? '/en/search' : '/hladat'}?q=${encodeURIComponent(q)}` : null, groups: hladaj(q, lang, true) })
}
