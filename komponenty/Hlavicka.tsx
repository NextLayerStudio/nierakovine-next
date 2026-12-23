import { spolocne } from '@/lib/obsah'

export function Hlavicka({ lang }: { lang: string }) {
  const h = spolocne().hlavicka[lang]
  return (
    <>
      <div id="topArea" dangerouslySetInnerHTML={{ __html: h.top }} />
      <div id="menuArea" dangerouslySetInnerHTML={{ __html: h.menu }} />
    </>
  )
}
