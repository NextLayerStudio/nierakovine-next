import type { NextConfig } from 'next'
import { POVODNE, POVODNY_WEB } from './lib/povodny'
import presmerovania from './presmerovania.json'

// Rovnaké ukladanie v prehliadači ako na pôvodnom webe; skripty len s verziou v adrese (?v=…).
const rok = [{ key: 'Cache-Control', value: 'public, max-age=31536000' }]

export default {
  outputFileTracingIncludes: { '/**': ['./obsah/**/*'] },
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  headers: async () => [
    { source: '/povodny/:p*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    // Kým web beží na skúšobnej adrese (*.vercel.app), nesmie sa dostať do vyhľadávačov ako kópia nierakovine.sk.
    { source: '/:p*', missing: [{ type: 'host', value: '(www\\.)?nierakovine\\.sk' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    { source: '/:priecinok(fonts|design|images|skin|gt|hpv|vianoce)/:p*', headers: rok },
    { source: '/js/:p*', has: [{ type: 'query', key: 'v' }], headers: rok },
  ],
  redirects: async () => Object.entries(presmerovania).map(([source, destination]) => ({ source, destination, statusCode: 301 as const })),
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
