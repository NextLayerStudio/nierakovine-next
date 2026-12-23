import zoznam from '../obsah/zoznam.json'
import { POVODNE } from './povodny'

// Trasy, ktoré skladá Next.js sám a v zozname stránok nie sú.
const VLASTNE = ['/hladat', '/en/search', '/en/api/search', '/kalendar-podujati/ics', '/event-calendar/ics']
const pod = (cesta: string, zaklady: string[]) => zaklady.some((z) => cesta === z || cesta.startsWith(z + '/'))

/** Anglická otázka v poradni je na pôvodnom webe tá istá slovenská stránka s anglickou hlavičkou. */
export const zdroj = (cesta: string) => (cesta.startsWith('/en/online-poradna/otazka/') ? cesta.slice(3) : cesta)

export const existuje = (cesta: string) => Object.hasOwn(zoznam, zdroj(cesta)) || pod(cesta, VLASTNE) || pod(cesta, POVODNE)

/** Staré a nepresné adresy, ktoré pôvodný web presmeruje: /clanok/nazov, /a/iny-nazov-155, /online-poradna/otazka/611. */
export function presun(cesta: string): string | undefined {
  const m = cesta.match(/^(\/clanok\/|(?:\/en)?\/a\/|(?:\/en)?\/online-poradna\/otazka\/)([^/]+)$/)
  if (!m) return
  const [, cast, nazov] = m, adresy = Object.keys(zoznam)
  if (cast === '/clanok/') return adresy.find((a) => a.startsWith('/a/' + nazov) && /^-\d+$/.test(a.slice(3 + nazov.length)))
  const clanok = cast.endsWith('/a/'), id = nazov.match(clanok ? /-(\d+)$/ : /^(\d+)(?:-|$)/)?.[1]
  if (cast.startsWith('/en/online')) { const sk = presun(cesta.slice(3)); return sk && '/en' + sk }
  return id && adresy.find((a) => a.startsWith(cast) && (clanok ? a.endsWith('-' + id) : a.startsWith(cast + id + '-')))
}
