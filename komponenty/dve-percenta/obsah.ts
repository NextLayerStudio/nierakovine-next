// Údaje a texty, ktoré sa menia každý rok: termíny, tlačivá a odkaz na zápis v notárskom registri.

export const ORGANIZACIA = {
  ico: '50654896',
  nazov: 'NIE RAKOVINE',
  iban: 'SK31 1100 0000 0029 4004 8994',
  email: 'office@nierakovine.sk',
  register: 'https://www.notar.sk/poberatel/?actId=6ae2f7bb71ae5a164f948b28',
  darujme: 'https://nierakovine.darujme.sk/podporte-nas-7cf50-e6b5a/',
  letak: '/files/2025/2025-02-10-plagat-2-percenta.jpg',
} as const

type Krok = { nadpis: string; text: string }
type Subor = { nazov: string; adresa: string }
export type Postup = { id: string; volba: string; nadpis: string; termin: string; kroky: Krok[]; subory: Subor[]; poznamka: string }

const TLACIVA_2025 = 'Tieto tlačivá sú za rok 2025. Tlačivá za rok 2026 sem doplníme, len čo budú pripravené.'
const DOBROVOLNIK: Subor = { nazov: 'Potvrdenie o dobrovoľníckej činnosti, vzor', adresa: '/files/2026/2026-01-31-potvrdenie-o-dobrovolnickej-cinnosti-vzor.docx' }

export const POSTUPY: Postup[] = [
  {
    id: 'zamestnanec',
    volba: 'Som zamestnanec',
    nadpis: 'Daň za mňa rieši zamestnávateľ',
    termin: 'do 30. apríla 2027',
    kroky: [
      { nadpis: 'Požiadajte o ročné zúčtovanie dane', text: 'Zamestnávateľovi to povedzte do 15. februára 2027.' },
      { nadpis: 'Vypýtajte si potvrdenie o zaplatení dane', text: 'Vystaví vám ho zamestnávateľ. Nájdete v ňom sumu dane aj dátum, kedy bola zaplatená.' },
      { nadpis: 'Vyplňte vyhlásenie', text: 'Naše údaje sú v ňom predvyplnené. Doplňte svoje, dátum zaplatenia dane z potvrdenia a sumu, ktorú nám chcete venovať. Najmenej 3 €.' },
      { nadpis: 'Obe tlačivá doručte na daňový úrad', text: 'Môžete ich podať na ktoromkoľvek daňovom úrade, osobne, poštou alebo elektronicky.' },
    ],
    subory: [
      { nazov: 'Vyhlásenie s našimi údajmi', adresa: '/files/2026/2026-02-02-nierakovine-vyhlasenie-fo-2025-edit.pdf' },
      { nazov: 'Potvrdenie o zaplatení dane', adresa: '/files/2026/2026-01-31-vyhlasenie-a-potvrdenie-o-zaplateni-dane.pdf' },
      { nazov: 'Žiadosť o ročné zúčtovanie', adresa: '/files/2026/2026-02-02-ziadost-o-rocne-zuctovanie.pdf' },
      { nazov: 'Poučenie k vyhláseniu', adresa: '/files/2026/2026-02-02-poucenie-k-vyhlaseniu-1.pdf' },
      DOBROVOLNIK,
    ],
    poznamka: TLACIVA_2025,
  },
  {
    id: 'priznanie',
    volba: 'Podávam si priznanie',
    nadpis: 'Daňové priznanie si podávam sám',
    termin: 'do 31. marca 2027',
    kroky: [
      { nadpis: 'Nájdite v priznaní časť o podiele zaplatenej dane', text: 'Je v type A aj v type B. Žiadne ďalšie tlačivo nepotrebujete.' },
      { nadpis: 'Vpíšte naše IČO, názov a sumu', text: 'Najviac 2 % z dane, najmenej 3 €. IČO zarovnajte vpravo.' },
      { nadpis: 'Podajte priznanie a zaplaťte daň', text: 'Celú daň platíte daňovému úradu. Náš podiel nám pošle on.' },
    ],
    subory: [
      { nazov: 'Daňové priznanie typ A', adresa: '/files/2026/2026-01-31-dpfo-a-v24-edit.pdf' },
      { nazov: 'Potvrdenie o podaní, typ A', adresa: '/files/2026/2026-01-31-dpfo-a-v24-potvrdenie-edit.pdf' },
      { nazov: 'Daňové priznanie typ B', adresa: '/files/2026/2026-01-31-dpfo-b-v24-edit.pdf' },
      { nazov: 'Potvrdenie o podaní, typ B', adresa: '/files/2026/2026-01-31-dpfo-b-v24-potvrdenie-edit.pdf' },
      DOBROVOLNIK,
    ],
    poznamka: TLACIVA_2025,
  },
  {
    id: 'firma',
    volba: 'Som firma',
    nadpis: 'Podávam priznanie za firmu',
    termin: 'do 31. marca 2027',
    kroky: [
      { nadpis: 'Zistite, či môžete venovať 1 % alebo 2 %', text: 'Ak firma do podania priznania darovala na verejnoprospešný účel aspoň 0,5 % z dane, môže poukázať 2 %. Inak 1 %.' },
      { nadpis: 'Vpíšte naše IČO, názov a sumu', text: 'Patria do časti o podiele zaplatenej dane. Najmenej 8 € pre jedného prijímateľa, prijímateľov môže byť aj viac.' },
      { nadpis: 'Zaškrtnite súhlas so zaslaním údajov', text: 'Dozvieme sa tak názov vašej firmy a budeme vám môcť poďakovať. Sumu nám úrad neprezradí.' },
      { nadpis: 'Podajte priznanie a zaplaťte daň', text: 'Ak firme ostane nedoplatok dlhšie ako 15 dní po termíne, úrad nám podiel nepošle.' },
    ],
    subory: [{ nazov: 'Žiadosť o príspevok pre vašu firmu', adresa: '/files/2026/2026-01-15-ziadost-o-prispevok-2perc-z-dane.pdf' }],
    poznamka: 'Žiadosť je za rok 2025. Novú, za rok 2026, sem doplníme, len čo bude pripravená.',
  },
]

export const OTAZKY = [
  { otazka: 'Stojí ma to niečo navyše?', odpoved: 'Nie. Daň zaplatíte v rovnakej výške. Ak podiel nikomu nevenujete, ostane štátu.' },
  { otazka: 'Kedy môžem venovať 3 %?', odpoved: 'Keď ste v roku 2026 odpracovali aspoň 40 hodín ako dobrovoľník. K tlačivám priložte potvrdenie od organizácie, pre ktorú ste pracovali.' },
  { otazka: 'Môžem podporiť vás aj svojich rodičov?', odpoved: 'Áno. Podiel pre rodičov na dôchodku je samostatný, takže o náš podiel neprídeme.' },
  { otazka: 'Potrebujem číslo vášho účtu?', odpoved: 'Nie. Peniaze nám prevedie daňový úrad, do tlačív stačí IČO a názov.' },
  { otazka: 'Kedy vám peniaze prídu?', odpoved: 'Daňový úrad má na prevod približne tri mesiace od splnenia podmienok.' },
]
