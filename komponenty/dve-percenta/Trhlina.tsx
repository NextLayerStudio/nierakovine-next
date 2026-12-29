import { TRHLINY } from './trhliny'

const FARBY = {
  fialova: { obal: '', vlakno: 'fill-white', papier: 'fill-tmava' },
  fialovaZBielej: { obal: 'bg-white', vlakno: 'fill-jemna', papier: 'fill-tmava' },
  biela: { obal: '', vlakno: 'fill-jemna', papier: 'fill-white' },
  ruzova: { obal: 'bg-white', vlakno: 'fill-jemna', papier: 'fill-bleda' },
}

type Props = { tvar: keyof typeof TRHLINY; farba: keyof typeof FARBY; className?: string }

/** Prechod medzi časťami stránky ako roztrhnutý papier. `farba` je farba časti, ktorá nasleduje. */
export function Trhlina({ tvar, farba, className = '' }: Props) {
  const { obal, vlakno, papier } = FARBY[farba]
  return (
    <svg className={`relative z-1 block h-[max(60px,5vw)] w-full ${obal} ${className}`} viewBox="0 0 1440 72" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path className={vlakno} d={TRHLINY[tvar].vlakno} />
      <path className={papier} d={TRHLINY[tvar].papier} />
    </svg>
  )
}
