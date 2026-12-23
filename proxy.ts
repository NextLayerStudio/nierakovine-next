import { NextResponse, type NextRequest } from 'next/server'
import { existuje, presun } from './lib/adresy'
import { POVODNY_WEB } from './lib/povodny'

// Druhé adresy, na ktorých pôvodný web ukáže tú istú stránku bez presmerovania.
const DRUHE_ADRESY: Record<string, string> = { '/stuzka-nadeje': '/stuzka', '/giving-tuesday': '/givingtuesday' }

export function proxy(req: NextRequest) {
  const { pathname, search, searchParams } = req.nextUrl

  // Odoslané formuláre a ich potvrdenia vybavuje pôvodný systém (databáza, e-maily, ochrana proti botom).
  const zapis = req.method !== 'GET' && req.method !== 'HEAD'
  const potvrdenie = ['odoslane', 'komu', 'selected', 'ziadost'].some((p) => searchParams.has(p))
  if (zapis || potvrdenie) return NextResponse.rewrite(POVODNY_WEB + pathname + search)

  let cesta: string
  try { cesta = decodeURIComponent(pathname) } catch { cesta = pathname }
  if (Object.hasOwn(DRUHE_ADRESY, cesta)) return NextResponse.rewrite(new URL(DRUHE_ADRESY[cesta] + search, req.url))
  if (existuje(cesta) || /\.\w{2,5}$/.test(cesta)) return
  const kam = presun(cesta)
  if (kam) return NextResponse.redirect(new URL(kam.split('/').map(encodeURIComponent).join('/') + search, req.url), 301)
  return NextResponse.rewrite(new URL('/_not-found', req.url))
}

export const config = { matcher: ['/((?!_next/|povodny/|api/).*)'] }
