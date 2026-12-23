import { Web } from '@/komponenty/Web'
import { nacitaj, type Stranka } from '@/lib/obsah'

export default function NotFound() {
  return (
    <html lang="sk">
      <body className="bodyClass"><Web s={nacitaj<Stranka>('404')} /></body>
    </html>
  )
}
