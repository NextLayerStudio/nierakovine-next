// Údaje a texty, ktoré sa menia každý rok: termíny, tlačivá a odkaz na zápis v notárskom registri.

export const ORGANIZACIA = {
  ico: '50654896',
  nazov: 'NIE RAKOVINE',
  iban: 'SK31 1100 0000 0029 4004 8994',
  email: 'office@nierakovine.sk',
  register: 'https://www.notar.sk/poberatel/?actId=6ae2f7bb71ae5a164f948b28',
  darujme: 'https://nierakovine.darujme.sk/podporte-nas-7cf50-e6b5a/',
  facebook: 'https://www.facebook.com/nierakovine',
  instagram: 'https://www.instagram.com/nie_rakovine/',
  linka: '0800 800 183',
  letak: '/files/2025/2025-02-10-plagat-2-percenta.jpg',
} as const

export type Subor = { nazov: string; ucel: string; adresa: string; predvyplnene?: true }
type Krok = { nadpis: string; text: string; subory?: Subor[] }
export type Postup = {
  id: string
  volba: string
  nadpis: string
  termin: string
  kroky: Krok[]
  /** Tlačivo, bez ktorého to nejde. Na stránke je zvýraznené. */
  hlavne: Subor[]
  dalsie: Subor[]
  poznamkaKSuborom?: string
  dobreVediet: string[]
}

/** Rok, za ktorý sú tlačivá nižšie. Po výmene súborov zmeňte aj `aktualne`, upozornenie na stránke zmizne. */
export const TLACIVA = { rok: 2025, novyRok: 2026, aktualne: false }

const ZIADOST_ZUCTOVANIE: Subor = {
  nazov: 'Žiadosť o ročné zúčtovanie',
  ucel: 'Vyplníte ju a odovzdáte zamestnávateľovi.',
  adresa: '/files/2026/2026-02-02-ziadost-o-rocne-zuctovanie.pdf',
}
const POTVRDENIE_O_DANI: Subor = {
  nazov: 'Potvrdenie o zaplatení dane',
  ucel: 'Vyplní vám ho zamestnávateľ.',
  adresa: '/files/2026/2026-01-31-vyhlasenie-a-potvrdenie-o-zaplateni-dane.pdf',
}
const VYHLASENIE: Subor = {
  nazov: 'Vyhlásenie o poukázaní 2 %',
  ucel: 'Doplníte svoje údaje a sumu a pošlete na daňový úrad.',
  adresa: '/files/2026/2026-02-02-nierakovine-vyhlasenie-fo-2025-edit.pdf',
  predvyplnene: true,
}
const POUCENIE: Subor = {
  nazov: 'Poučenie k vyhláseniu',
  ucel: 'Pomôcka, ako vyplniť jednotlivé riadky.',
  adresa: '/files/2026/2026-02-02-poucenie-k-vyhlaseniu-1.pdf',
}
const DOBROVOLNIK: Subor = {
  nazov: 'Potvrdenie o dobrovoľníckej činnosti',
  ucel: 'Vzor. Potrebujete ho, len ak venujete 3 %.',
  adresa: '/files/2026/2026-01-31-potvrdenie-o-dobrovolnickej-cinnosti-vzor.docx',
}
const PRIZNANIE_A: Subor = {
  nazov: 'Daňové priznanie typ A',
  ucel: 'Ak máte príjmy len zo zamestnania.',
  adresa: '/files/2026/2026-01-31-dpfo-a-v24-edit.pdf',
  predvyplnene: true,
}
const PRIZNANIE_B: Subor = {
  nazov: 'Daňové priznanie typ B',
  ucel: 'Ak podnikáte alebo máte aj iné príjmy.',
  adresa: '/files/2026/2026-01-31-dpfo-b-v24-edit.pdf',
  predvyplnene: true,
}
const PODANIE_A: Subor = {
  nazov: 'Potvrdenie o podaní, typ A',
  ucel: 'Doklad, že ste priznanie typu A podali.',
  adresa: '/files/2026/2026-01-31-dpfo-a-v24-potvrdenie-edit.pdf',
}
const PODANIE_B: Subor = {
  nazov: 'Potvrdenie o podaní, typ B',
  ucel: 'Doklad, že ste priznanie typu B podali.',
  adresa: '/files/2026/2026-01-31-dpfo-b-v24-potvrdenie-edit.pdf',
}
const ZIADOST_FIRMA: Subor = {
  nazov: 'Žiadosť o príspevok 2 % z dane',
  ucel: 'List, ktorý môžete dať svojmu zamestnávateľovi.',
  adresa: '/files/2026/2026-01-15-ziadost-o-prispevok-2perc-z-dane.pdf',
}
const LETAK: Subor = { nazov: 'Leták o 2 %', ucel: 'Na nástenku alebo do e-mailu kolegom.', adresa: ORGANIZACIA.letak }

const DOBROVOLNICI = 'Ak ste v roku 2026 odpracovali aspoň 40 hodín ako dobrovoľník, môžete venovať 3 %. Priložte potvrdenie od organizácie, pre ktorú ste pracovali.'

export const POSTUPY: Postup[] = [
  {
    id: 'zamestnanec',
    volba: 'Som zamestnanec',
    nadpis: 'Daň za mňa rieši zamestnávateľ',
    termin: 'do 30. apríla 2027',
    kroky: [
      { nadpis: 'Požiadajte o ročné zúčtovanie dane', text: 'Žiadosť odovzdajte zamestnávateľovi do 15. februára 2027.', subory: [ZIADOST_ZUCTOVANIE] },
      { nadpis: 'Vypýtajte si potvrdenie o zaplatení dane', text: 'Vystaví vám ho zamestnávateľ. Nájdete v ňom sumu dane aj dátum, kedy bola zaplatená.', subory: [POTVRDENIE_O_DANI] },
      { nadpis: 'Vyplňte vyhlásenie', text: 'Naše údaje sú v ňom predvyplnené. Doplňte svoje, dátum zaplatenia dane z potvrdenia a sumu, ktorú nám chcete venovať. Najmenej 3 €.', subory: [VYHLASENIE, POUCENIE] },
      { nadpis: 'Vyhlásenie aj potvrdenie doručte na daňový úrad', text: 'Môžete ich podať na ktoromkoľvek daňovom úrade, osobne, poštou alebo elektronicky.' },
    ],
    hlavne: [VYHLASENIE],
    dalsie: [ZIADOST_ZUCTOVANIE, POTVRDENIE_O_DANI, POUCENIE, DOBROVOLNIK],
    dobreVediet: [
      DOBROVOLNICI,
      'Venovať môžete aj menej ako 2 %, najmenej však 3 €.',
      'Číslo nášho účtu nikam nepíšete. Peniaze nám pošle daňový úrad.',
    ],
  },
  {
    id: 'priznanie',
    volba: 'Podávam si priznanie',
    nadpis: 'Daňové priznanie si podávam sám',
    termin: 'do 31. marca 2027',
    kroky: [
      { nadpis: 'Nájdite v priznaní časť o podiele zaplatenej dane', text: 'Je v type A aj v type B. V našich tlačivách sú IČO a názov už vyplnené.', subory: [PRIZNANIE_A, PRIZNANIE_B] },
      { nadpis: 'Skontrolujte naše IČO a názov a doplňte sumu', text: 'Najviac 2 % z dane, najmenej 3 €. Ak vypĺňate vlastné tlačivo, IČO zarovnajte vpravo.' },
      { nadpis: 'Podajte priznanie a zaplaťte daň', text: 'Celú daň platíte daňovému úradu. Náš podiel nám pošle on.' },
    ],
    hlavne: [PRIZNANIE_A, PRIZNANIE_B],
    dalsie: [PODANIE_A, PODANIE_B, DOBROVOLNIK],
    dobreVediet: [
      DOBROVOLNICI,
      'Samostatné vyhlásenie už nepodávate, všetko je v daňovom priznaní.',
      'Podiel môžete poukázať aj rodičom na dôchodku. O náš tým neprídeme.',
    ],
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
    hlavne: [ZIADOST_FIRMA],
    dalsie: [LETAK],
    poznamkaKSuborom: 'Podiel firma vypĺňa priamo vo svojom daňovom priznaní. Tieto súbory pomôžu, ak o ňom chcete povedať vedeniu.',
    dobreVediet: [
      'Viac prijímateľov uvediete v prílohe na konci daňového priznania.',
      'Darovacie zmluvy k priznaniu neprikladáte. Odložte si ich pre prípad kontroly.',
      'Číslo nášho účtu nikam nepíšete. Peniaze nám pošle daňový úrad.',
    ],
  },
]

export const OTAZKY = [
  { otazka: 'Stojí ma to niečo navyše?', odpoved: 'Nie. Daň zaplatíte v rovnakej výške. Ak podiel nikomu nevenujete, ostane štátu.' },
  { otazka: 'Kedy môžem venovať 3 %?', odpoved: 'Keď ste v roku 2026 odpracovali aspoň 40 hodín ako dobrovoľník. K tlačivám priložte potvrdenie od organizácie, pre ktorú ste pracovali.' },
  { otazka: 'Môžem podporiť vás aj svojich rodičov?', odpoved: 'Áno. Podiel pre rodičov na dôchodku je samostatný, takže o náš podiel neprídeme.' },
  { otazka: 'Môžem podiel rozdeliť medzi viac organizácií?', odpoved: 'Ako fyzická osoba nie, vyberáte si jednu. Firma môže podporiť aj viac organizácií, každú sumou najmenej 8 €.' },
  { otazka: 'Dozviete sa, že som vám prispel?', odpoved: 'Len ak v tlačive zaškrtnete súhlas so zaslaním údajov. Úrad nám potom pošle vaše meno a adresu, sumu nie.' },
  { otazka: 'Čo ak nestihnem termín?', odpoved: 'Po termíne nám už úrad podiel nepošle. Ak máte priznanie s riadne predĺženou lehotou, platí pre vás tá predĺžená.' },
  { otazka: 'Potrebujem číslo vášho účtu?', odpoved: 'Nie. Peniaze nám prevedie daňový úrad, do tlačív stačí IČO a názov.' },
  { otazka: 'Kedy vám peniaze prídu?', odpoved: 'Daňový úrad má na prevod približne tri mesiace od splnenia podmienok.' },
]

/** Zdroj: nierakovine.sk/kto-sme */
export const CISLA = [
  { cislo: '1 000+', popis: 'pacientom ročne pomôžeme v našich poradniach' },
  { cislo: '1 250', popis: 'otázok ročne zodpovieme na bezplatnej linke' },
  { cislo: '1 000+', popis: 'odpovedí ročne napíšu odborníci v online poradni' },
  { cislo: '41', popis: 'miest sme navštívili s turné o prevencii' },
]

/** Zdroj: nierakovine.sk/pacientske-poradne */
export const PORADNE = [
  { mesto: 'Bratislava', miesto: 'Národný onkologický ústav', hodiny: 'pondelok a streda 9.00 – 12.00' },
  { mesto: 'Trnava', miesto: 'Fakultná nemocnica, onkologická klinika', hodiny: 'streda 9.00 – 12.00' },
  { mesto: 'Nitra', miesto: 'Fakultná nemocnica, onkologický pavilón', hodiny: 'streda 9.00 – 12.00' },
  { mesto: 'Banská Bystrica', miesto: 'Nemocnica F. D. Roosevelta', hodiny: 'streda 9.00 – 12.00' },
  { mesto: 'Prešov', miesto: 'Fakultná nemocnica, klinická onkológia', hodiny: 'streda 9.00 – 12.00' },
  { mesto: 'Košice', miesto: 'Východoslovenský onkologický ústav', hodiny: 'streda 9.00 – 12.00' },
]
