import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { NextConfig } from 'next'
import { POVODNE, POVODNY_WEB } from './lib/povodny'
import presmerovania from './presmerovania.json'

// Rovnaké ukladanie v prehliadači ako na pôvodnom webe; skripty len s verziou v adrese (?v=…).
const rok = [{ key: 'Cache-Control', value: 'public, max-age=31536000' }]

// Poradňa a vyhľadávanie sa menia len s novým nasadením, preto ich Vercel drží v CDN a nepočíta pri každej návšteve.
// Potvrdenia formulárov idú z pôvodného systému a do spoločnej cache nesmú (pozri proxy.ts).
const mesiac = [{ key: 'Vercel-CDN-Cache-Control', value: 'max-age=2592000' }]
const bezFormularov = ['odoslane', 'komu', 'selected', 'ziadost'].map((key) => ({ type: 'query' as const, key }))

export default {
  env: { VERZIA_CSS: createHash('md5').update(readFileSync('public/css/web.css')).digest('hex').slice(0, 8) },
  outputFileTracingIncludes: { '/**': ['./obsah/**/*'] },
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  headers: async () => [
    { source: '/povodny/:p*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    // Kým web beží na skúšobnej adrese (*.vercel.app), nesmie sa dostať do vyhľadávačov ako kópia nierakovine.sk.
    { source: '/:p*', missing: [{ type: 'host', value: '(www\\.)?nierakovine\\.sk' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    { source: '/:priecinok(fonts|design|images|skin|gt|hpv|vianoce)/:p*', headers: rok },
    { source: '/:cesta(online-poradna|en/online-poradna|hladat|en/search|api/hladat|en/api/search|api/dalsie-clanky|api/online-poradna/otazky)', missing: bezFormularov, headers: mesiac },
    { source: '/:priecinok(js|css)/:p*', has: [{ type: 'query', key: 'v' }], headers: rok },
  ],
  redirects: async () => [
    ...Object.entries(presmerovania).map(([source, destination]) => ({ source, destination, statusCode: 301 as const })),
    // Videá a archívy (desiatky MB) idú priamo z pôvodného servera, aby sa neplatil prenos cez Vercel.
    { source: '/files/:p(.*\\.(?:mp4|mov|webm|zip))', destination: `${POVODNY_WEB}/files/:p`, permanent: false },
  ],
  rewrites: async () => ({
    beforeFiles: [{ source: '/povodny/:p*', destination: `${POVODNY_WEB}/:p*` }],
    // Samotná adresa zvlášť: z /login/:p* by Vercel spravil /login/ a pôvodný web by presmerovaním zacyklil.
    afterFiles: POVODNE.flatMap((z) => [
      { source: z, destination: POVODNY_WEB + z },
      { source: `${z}/:p+`, destination: `${POVODNY_WEB}${z}/:p+` },
    ]),
    fallback: [],
  }),
} satisfies NextConfig
