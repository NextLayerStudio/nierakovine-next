import { POSTUPY, TLACIVA } from './obsah'
import { Stiahnut } from './Stiahnut'
import { pevne } from './typografia'

const PASY = ['bg-fialova', 'bg-[#b04f88]', 'bg-tmava']

/** Všetky dokumenty naraz, rozdelené podľa toho, kto ich potrebuje. */
export function Tlaciva() {
  return (
    <section id="tlaciva" className="scroll-mt-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
      <div className="mx-auto max-w-[70rem] px-5 md:px-8">
        <h2>Tlačivá na stiahnutie</h2>
        <p className="mt-4 max-w-[38rem] text-[1.15rem] text-popis">Nájdite, čo sa vás týka. Tlačivá sú zoradené tak, ako ich budete potrebovať.</p>
        {!TLACIVA.aktualne && (
          <p className="mt-5 max-w-[46rem] rounded-lg border-l-4 border-ruzova bg-bleda px-4 py-3 text-base/normal">
            <strong>Tieto tlačivá sú za rok {TLACIVA.rok}.</strong> Tlačivá za rok {TLACIVA.novyRok} sem doplníme, len čo budú pripravené.
          </p>
        )}
        <div className="mt-8 grid gap-8 lg:grid-cols-3 lg:gap-6">
          {POSTUPY.map((p, i) => (
            <section key={p.id} aria-labelledby={`tl-${p.id}`} className="flex flex-col">
              <div className={`perforacia-dole rounded-t-[.9rem] px-5 pt-5 pb-6 ${PASY[i]}`}>
                <h3 id={`tl-${p.id}`} className="text-white">{p.volba}</h3>
                <p className="rukou mt-1.5 text-[1.45rem] text-white">{pevne(p.termin)}</p>
              </div>
              <div className="flex flex-1 flex-col rounded-b-[.9rem] border-2 border-t-0 border-linka px-5 pb-5">
                <ul>
                  {p.subory.map((s) => (
                    <li key={s.adresa} className="border-b border-dashed border-prerus py-5">
                      <h4>{pevne(s.nazov)}</h4>
                      {s.predvyplnene && <p className="rukou mt-1 text-[1.3rem] text-[#b04f88]">naše údaje sú už vyplnené</p>}
                      <p className="mt-1 mb-3 text-base/normal text-popis">{pevne(s.ucel)}</p>
                      <Stiahnut subor={s} napis="Stiahnuť" plne />
                    </li>
                  ))}
                </ul>
                {p.poznamkaKSuborom && <p className="pt-5 text-base/normal text-popis">{pevne(p.poznamkaKSuborom)}</p>}
                <p className="mt-auto pt-5"><a href={`#${p.id}`} className="podciarknute font-nadpis font-bold">Ako na to krok za krokom</a></p>
              </div>
            </section>
          ))}
        </div>
      </div>
    </section>
  )
}
