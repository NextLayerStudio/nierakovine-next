import { Web } from '@/komponenty/Web'
import { stranka } from '@/lib/obsah'

// Jediná anglická stránka mimo /en, preto má vlastnú trasu (iný jazyk hlavičky a <html lang>).
export default function Page() {
  return <Web s={stranka('/event-calendar')!} />
}
