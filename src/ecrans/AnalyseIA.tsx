import { useState } from 'react'
import { analyseIA, MAX_SEANCES_IA, REPERE_IA } from '../donnees/analyse-ia'
import type { Donnees } from '../donnees/base'
import { provenance } from '../navigation'
import { Ecran, Icone } from './Cadre'
import { CopierIA } from './CopierIA'

export function AnalyseIA({ d }: { d: Donnees }) {
  const [info, montrer] = useState(false)
  const { texte, nombre, revus, exercices } = analyseIA(d, Date.now())
  return <Ecran fixe titre="Bilan IA" retour={provenance() === 'progres' ? 'progres' : 'progres/seances'} classe="outil-ia"
    action={<button className="ia-info" aria-label="À propos de la bêta" aria-expanded={info} onClick={() => montrer(!info)}><span className="ia-beta">Bêta</span><Icone n="info" /></button>}>
    <div className="ia-flux defile">
      {info && <p className="precision-exo">Seules les {MAX_SEANCES_IA} dernières séances avec des exercices comparables du programme actif sont retenues. Les noms personnalisés, les notes, tes mesures et tes gênes restent dans l’app. Rien n’est envoyé automatiquement.</p>}
      <section className="carte">
        <h2>Analyser avec une IA</h2>
        <div className="ia-profil">
          <b>{d.programme?.nom ?? 'Aucun programme sélectionné'}</b>
          {!exercices ? <small>Choisis un programme avec des exercices pour obtenir un bilan.</small>
            : <small>{nombre === 0 ? 'Aucune séance à comparer' : nombre === 1 ? '1 séance retenue' : `${nombre} séances retenues`}
              {revus > 0 && (revus === 1 ? ' · 1 exercice répété' : ` · ${revus} exercices répétés`)}</small>}
        </div>
        <p>Colle le prompt dans l’IA de ton choix. Il résume ton profil sportif, tes objectifs et tes résultats, charges comprises.</p>
        <CopierIA texte={texte} />
      </section>
      <section className="carte">
        <h2><Icone n="info" />Quand faire le point ?</h2>
        <p>À tout moment. Le bilan est plus utile après <strong>{REPERE_IA} séances</strong>, avec au moins deux passages par exercice.</p>
        {(nombre < REPERE_IA || !revus) && <p>Pour l’instant, le prompt demande surtout quoi observer, sans proposer de nouveaux chiffres.</p>}
      </section>
      <p className="petit-texte">L’IA peut te conseiller de continuer ou d’ajuster un exercice. Tu choisis ensuite les conseils à appliquer dans « Programme ».</p>
      <a className="secondaire" href="#/programme">{d.programme ? 'Voir mon programme' : 'Choisir un programme'}<Icone n="droite" /></a>
    </div>
  </Ecran>
}
