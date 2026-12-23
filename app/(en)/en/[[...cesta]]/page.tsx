import { notFound } from 'next/navigation'
import { Web } from '@/komponenty/Web'
import { stranka } from '@/lib/obsah'

// Stránky sa vygenerujú pri prvej návšteve a potom sa už len podávajú z cache.
export const dynamic = 'force-static'
// Mapa má 4 MB, blízko limitu funkcie na Verceli (4,5 MB), preto ide medzi hotové súbory už pri zostavení.
export const generateStaticParams = async () => [{ cesta: [] }, { cesta: ['mapapomoci'] }]

export default async function Page({ params }: { params: Promise<{ cesta?: string[] }> }) {
  const { cesta = [] } = await params
  const s = stranka('/' + ['en', ...cesta].map(decodeURIComponent).join('/'))
  if (!s) notFound()
  return <Web s={s} />
}
