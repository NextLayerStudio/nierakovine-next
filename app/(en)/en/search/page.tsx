import { Web } from '@/komponenty/Web'
import { vysledky } from '@/lib/vysledky'

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return <Web s={vysledky([(await searchParams).q].flat()[0] ?? '', 'en')} />
}
