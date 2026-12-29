const NBSP = '\u00a0'

/** Pevné medzery: jednopísmenové predložky, čísla s jednotkou a dátumy sa nerozdelia na konci riadka. */
export const pevne = (text: string) =>
  text
    .replace(/(?<![\p{L}\d])([aikosuvz]) /giu, `$1${NBSP}`)
    .replace(/(\d) (?=[%€])/g, `$1${NBSP}`)
    .replace(/(\d\.) (\p{L}+) (?=\d{4})/gu, `$1${NBSP}$2${NBSP}`)
