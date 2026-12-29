# nierakovine.sk v Next.js

Verejný web nierakovine.sk prenesený 1:1 do Next.js. HTML, CSS a skripty sú pôvodné, Next.js ich skladá a podáva.

## Spustenie

    npm install
    cp .env.example .env.local
    npm run build && npm start      # http://localhost:3010

Lokálne musí bežať aj pôvodný web na http://127.0.0.1:8090 (`../nierakovine-novy-web`), podáva obrázky, dokumenty a formuláre.

## Kde čo je

| Miesto | Čo tam je |
|---|---|
| `obsah/` | obsah všetkých stránok, spoločná hlavička a pätička, poradňa, vyhľadávanie (generuje `npm run obsah`, needitovať ručne) |
| `app/`, `komponenty/`, `lib/` | trasy, kostra stránky, vyhľadávanie, filtre poradne |
| `komponenty/dve-percenta/` | vlastná stránka 2 % z dane (React, TypeScript, Tailwind); termíny, tlačivá a texty postupu sú v `obsah.ts` |
| `public/` | pôvodné CSS, skripty, fonty a grafika |
| `lib/povodny.ts` | čo ostáva na pôvodnom systéme: admin, formuláre, objednávky Stužky, veľké súbory |
| `presmerovania.json` | presmerovania starých adries |

## Obsah

`npm run obsah` stiahne aktuálny obsah zo živého webu (približne 15 minút), potom treba nový build. Zmena v admine pôvodného webu sa tu inak neprejaví.

## Kontrola

`npm test` porovná stránky bežiaceho webu so živým originálom (`npm test -- 300` pre viac stránok).

## Vercel

- `POVODNY_WEB` netreba nastavovať, kým doména nierakovine.sk ukazuje na pôvodný server.
- Pred presunom domény na Vercel musí pôvodný server dostať vlastnú adresu a tá musí byť v `POVODNY_WEB`, inak web volá sám seba.
- Google Tag Manager sa načíta a vyhľadávače web indexujú až na doméne nierakovine.sk, skúšobná adresa má `noindex`.
- Formuláre a `/admin` na Verceli idú na ostrý pôvodný web, odoslaný formulár je teda skutočný.
