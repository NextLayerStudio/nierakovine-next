import { spolocne, type Skript } from '@/lib/obsah'

export function Skripty({ zoznam }: { zoznam: Skript[] }) {
  return zoznam.map(({ kod, spolocny, src, ...atr }, i) => {
    const telo = kod ?? (spolocny === undefined ? undefined : spolocne().skripty[spolocny])
    return telo === undefined ? <script key={i} src={src} {...atr} /> : <script key={i} {...atr} dangerouslySetInnerHTML={{ __html: telo }} />
  })
}
