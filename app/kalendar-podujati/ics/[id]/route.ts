import { nacitaj } from '@/lib/obsah'

export function GET(req: Request) {
  const p = nacitaj<Record<string, { disp: string; telo: string }>>('kalendar')[new URL(req.url).pathname]
  if (!p) return new Response('Podujatie nenájdené', { status: 404 })
  return new Response(p.telo, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': p.disp } })
}
