import { useState } from 'react'
import { DUREES, JOURS, LIEUX, NIVEAUX, OBJECTIFS, texteMateriel, type Profil } from '../donnees/profil'
import { signature } from '../donnees/programme'
import { Ecran, Icone, Segments } from './Cadre'
import { Materiel } from './Questions'

type Reglages = Pick<Profil, 'objectif' | 'niveau' | 'lieu' | 'materiel' | 'jours' | 'duree'>

const options = <T extends string>(liste: Record<T, { nom: string }>) =>
  (Object.keys(liste) as T[]).map((k) => [k, liste[k].nom] as const)

/** Rien ne quitte ce brouillon avant la validation. Les autres champs restent ceux du profil. */
export function ParametresIA({ profil, reponse, valider }: { profil: Profil; reponse: boolean; valider: (p: Profil, modifie: boolean) => Promise<void> }) {
  const [brouillon, modifier] = useState<Partial<Reglages>>({})
  const [attente, patienter] = useState(false)
  const [echec, avertir] = useState(false)
  const p = { ...profil, ...brouillon }
  const modifie = signature(p) !== signature(profil)
  const changer = (x: Partial<Reglages>) => modifier((b) => ({ ...b, ...x }))
  const confirmer = async () => {
    if (attente) return
    patienter(true)
    try { await valider(p, modifie) }
    catch { patienter(false); avertir(true) }
  }

  return <Ecran fixe titre="Créer avec une IA" retour="programme" classe="outil-ia" action={<small className="ia-beta">Bêta</small>}
    pied={<>
      {echec && <p role="alert" className="erreur">Profil non enregistré. Réessaie.</p>}
      {modifie && reponse && <p className="petit-texte">Ces changements effaceront la réponse collée.</p>}
      <button className="principal" disabled={attente} onClick={confirmer}>{attente ? 'Enregistrement…' : 'Valider et voir le prompt'}<Icone n="droite" /></button>
    </>}>
    <div className="ia-flux ia-reglages defile">
      <p className="petit-texte">Valider met aussi ton profil à jour.</p>
      <section className="ia-reglage">
        <h2>But</h2>
        <Segments nom="But" choix={options(OBJECTIFS).filter(([k]) => k !== 'hyrox' || profil.objectif === 'hyrox')} valeur={p.objectif} choisir={(objectif) => changer({ objectif })} />
      </section>
      <section className="ia-reglage">
        <h2>Niveau</h2>
        <Segments nom="Niveau" choix={options(NIVEAUX)} valeur={p.niveau} choisir={(niveau) => changer({ niveau })} />
      </section>
      <section className="ia-reglage">
        <h2>Lieu</h2>
        <Segments nom="Lieu" choix={options(LIEUX)} valeur={p.lieu} choisir={(lieu) => changer({ lieu })} />
      </section>
      {p.lieu === 'maison' && <details className="ia-materiel groupe" onToggle={(x) => { if (x.currentTarget.open) x.currentTarget.scrollIntoView({ block: 'start' }) }}>
        <summary className="ligne"><span className="deux-lignes"><b>Matériel</b><small>{texteMateriel(p)}</small></span><Icone n="bas" /></summary>
        <Materiel materiel={p.materiel} changer={(materiel) => changer({ materiel })} />
      </details>}
      <div className="ia-rythme">
        <section className="ia-reglage">
          <h2>Jours par semaine</h2>
          <Segments nom="Jours par semaine" choix={JOURS.map((n) => [n, String(n)])} valeur={p.jours} choisir={(jours) => changer({ jours })} />
        </section>
        <section className="ia-reglage">
          <h2>Durée d’une séance</h2>
          <Segments nom="Durée d’une séance" choix={DUREES.map((n) => [n, `${n} min`])} valeur={p.duree} choisir={(duree) => changer({ duree })} />
        </section>
      </div>
    </div>
  </Ecran>
}
