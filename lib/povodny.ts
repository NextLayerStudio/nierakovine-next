export const POVODNY_WEB = (process.env.POVODNY_WEB || 'https://nierakovine.sk').replace(/\/$/, '')

/** Čo ostáva na pôvodnom systéme: veľké súbory, admin, platby a časti s prihlásením (vždy aj všetko pod touto adresou). */
export const POVODNE = [
  '/files', '/media', '/assets', '/sn', '/turne', '/data', '/banners', '/bundles',
  '/admin', '/login', '/logout', '/kosik', '/api', '/qr',
  '/stuzka/dakujeme', '/stuzka/thank-you', '/stuzka/obrazok', '/stuzka/cron',
  '/hpvakademia/ziadost', '/hpvakademia/najblizsia-zastavka', '/hpvakademia/zastavka', '/hpvakademia/listok',
  '/givingtuesday/pokracovat',
]
