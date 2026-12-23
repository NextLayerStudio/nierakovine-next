import { notFound } from 'next/navigation'
import { Web } from '@/komponenty/Web'
import { stranka } from '@/lib/obsah'
import { sFiltrom, type Parametre } from '@/lib/poradna'

export default async function Page({ searchParams }: { searchParams: Promise<Parametre> }) {
  const s = stranka('/en/online-poradna')
  if (!s) notFound()
  return <Web s={sFiltrom(s, await searchParams)} />
}
