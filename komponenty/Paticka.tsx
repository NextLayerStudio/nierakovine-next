import { spolocne } from '@/lib/obsah'

export function Paticka({ lang }: { lang: string }) {
  return <footer role="contentinfo" className="siteFooter" dangerouslySetInnerHTML={{ __html: spolocne().paticka[lang] }} />
}
