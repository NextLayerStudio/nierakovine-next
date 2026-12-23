import { nacitaj } from '@/lib/obsah'

export function GET(req: Request) {
  const p = new URL(req.url).searchParams, karty = nacitaj<string[]>('clanky')
  const od = Math.max(0, parseInt(p.get('offset') ?? '') || 0), limit = Math.min(12, Math.max(1, parseInt(p.get('limit') ?? '4') || 0))
  const cast = karty.slice(od, od + limit)
  return Response.json({ html: cast.join(''), count: cast.length, hasMore: karty.length > od + limit })
}
