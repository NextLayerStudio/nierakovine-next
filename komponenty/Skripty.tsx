import { spolocne, type Skript } from '@/lib/obsah'

// Pôvodný web vkladá do údajov kalendára dnešný dátum. Stránky sú tu predgenerované, preto ho doplní až prehliadač.
const DNES = `(function(){var k=document.getElementById('kalData');k.textContent=k.textContent.replace(/"dnes":"[^"]*"/,'"dnes":"'+new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Bratislava'})+'"')})()`

export function Skripty({ zoznam }: { zoznam: Skript[] }) {
  return zoznam.map(({ kod, spolocny, src, ...atr }, i) => {
    const telo = kod ?? (spolocny === undefined ? undefined : spolocne().skripty[spolocny])
    if (atr.id === 'kalData') return [<script key={i} {...atr} dangerouslySetInnerHTML={{ __html: telo! }} />, <script key={i + 'dnes'} dangerouslySetInnerHTML={{ __html: DNES }} />]
    return telo === undefined ? <script key={i} src={src} {...atr} /> : <script key={i} {...atr} dangerouslySetInnerHTML={{ __html: telo }} />
  })
}
