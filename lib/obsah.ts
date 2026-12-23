import { readFileSync } from 'node:fs'
import path from 'node:path'
import { zdroj } from './adresy'

type Atr = Record<string, string | true>
export type Skript = { src?: string; defer?: true; async?: true; type?: string; id?: string; kod?: string; spolocny?: string }
export type Stranka = {
  cesta: string; lang: 'sk' | 'en'; titulok: string; meta: Atr[]; link: Atr[]; jsonld: string[]; styly: string[]
  samostatna: boolean; pred: string; mainAtr: Atr; zaPatickou: string; main: string; skripty: Skript[]; skriptyHead: Skript[]
}
type Spolocne = { css: string; hlavicka: Record<string, { top: string; menu: string }>; paticka: Record<string, string>; skripty: Record<string, string> }

const pamat = new Map<string, unknown>()
/** JSON z priečinka obsah/ (plní ho `npm run obsah`). */
export function nacitaj<T>(meno: string): T {
  if (!pamat.has(meno)) pamat.set(meno, JSON.parse(readFileSync(path.join(process.cwd(), 'obsah', meno + '.json'), 'utf8')))
  return pamat.get(meno) as T
}
export const spolocne = () => nacitaj<Spolocne>('spolocne')

export function stranka(cesta: string): Stranka | null {
  const kluc = zdroj(cesta), subor = nacitaj<Record<string, string>>('zoznam')[kluc]
  if (typeof subor !== 'string') return null
  // stránky do pamäte neukladáme, sú ich tisíce a Next si výsledok drží sám
  const json = readFileSync(path.join(process.cwd(), 'obsah', 'stranky', subor + '.json'), 'utf8')
  return kluc === cesta ? JSON.parse(json) : { ...JSON.parse(json.replace(/(\/|%2F)online-poradna/g, '$1en$1online-poradna')), lang: 'en' }
}

export const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Malé písmená bez diakritiky — hľadanie nerozlišuje „pľúca“ a „pluca“. */
export const bezDiakritiky = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
