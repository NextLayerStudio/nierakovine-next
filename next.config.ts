import type { NextConfig } from 'next'
import { POVODNE, POVODNY_WEB } from './lib/povodny'
import presmerovania from './presmerovania.json'

export default {
  outputFileTracingIncludes: { '/**': ['./obsah/**/*'] },
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  headers: async () => [{ source: '/povodny/:p*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] }],
  redirects: async () => Object.entries(presmerovania).map(([source, destination]) => ({ source, destination, statusCode: 301 as const })),
  rewrites: async () => ({
    beforeFiles: [{ source: '/povodny/:p*', destination: `${POVODNY_WEB}/:p*` }],
    afterFiles: POVODNE.map((z) => ({ source: `${z}/:p*`, destination: `${POVODNY_WEB}${z}/:p*` })),
    fallback: [],
  }),
} satisfies NextConfig
