import { POSTUPY, TLACIVA } from './obsah'
import { Riadok } from './Stiahnut'
import { TrhaciListok } from './TrhaciListok'
import { pevne } from './typografia'

const FARBY = ['bg-fialova', 'bg-[#a8477f]']

/** Všetky dokumenty naraz, rozdelené podľa toho, kto ich potrebuje. */
export function Tlaciva() {
  return (
    <section id="tlaciva" className="scroll-mt-6 pt-10 pb-10 lg:pt-14">
      <div className="mx-auto max-w-[70rem] px-5 md:px-8">
        <h2>Tlačivá na stiahnutie</h2>
        {!TLACIVA.aktualne && (
          <p className="mt-4 max-w-[38rem] text-[1.15rem] text-popis">
            <strong className="text-atrament">Zatiaľ sú za rok {TLACIVA.rok}.</strong> Tlačivá za rok {TLACIVA.novyRok} sem doplníme, len čo budú pripravené.
          </p>
        )}
        {POSTUPY.map((p) => (
          <section key={p.id} aria-labelledby={`tl-${p.id}`} className="grid gap-7 py-12 not-last:border-b-2 not-last:border-linka lg:grid-cols-[.55fr_1.45fr] lg:gap-14 lg:py-16">
            <div>
              <h3 id={`tl-${p.id}`} className="text-[1.75rem]">{p.volba}</h3>
              <p className="rukou mt-3 origin-left -rotate-2 text-[1.65rem] text-[#a8477f]">stihnite {pevne(p.termin)}</p>
              {p.poznamkaKSuborom && <p className="mt-5 max-w-[30rem] text-base/normal text-popis">{pevne(p.poznamkaKSuborom)}</p>}
              <p className="mt-5"><a href={`#${p.id}`} className="podciarknute font-nadpis text-base font-bold">Ako na to krok za krokom</a></p>
            </div>
            <div>
              <div className="grid gap-4">
                {p.hlavne.map((s, i) => <TrhaciListok key={s.adresa} subor={s} farba={FARBY[i]} />)}
              </div>
              <div className="mt-4">
                {p.dalsie.map((s) => <Riadok key={s.adresa} subor={s} />)}
              </div>
            </div>
          </section>
        ))}
      </div>
    </section>
  )
}
