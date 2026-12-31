import { useRef, type ReactNode } from 'react'
import { lookDe, maTenue } from '../atelier'
import { placeDessin } from '../dessins'
import type { Donnees } from '../donnees/base'
import { changerPreference, nomDOrigine, nomMuscle, texteMaterielExercice, type Exercice, type Perso, type PreferenceExercice } from '../donnees/exercices'
import { TEMPO_APERCU, type Preferences } from '../donnees/seance'
import { mouvement, type Etat3D } from '../scene3d'
import { Feuille, Icone } from './Cadre'
import { Dessin } from './Dessin'
import { Salle3D } from './Salle3D'

/** Un exercice créé par la personne a une fiche, sans animation. */
export const aUnApercu = (exercice: string) => !!mouvement(exercice) && !!placeDessin(exercice)

export function VoirDessin({ e, vers }: { e: Exercice; vers: string }) {
  const mouvement = aUnApercu(e.id)
  return (
    <a className="voir" href={`#/${vers}`} aria-label={`${mouvement ? 'Voir le mouvement' : 'Voir la fiche'} : ${e.nom}`}>
      <Dessin id={e.id} /><i aria-hidden="true"><Icone n={mouvement ? 'jouer' : 'info'} /></i>
    </a>
  )
}

type ChoixProps = { e: Exercice; d: Donnees; changerPerso: (liste: Perso[]) => Promise<void>; exclusion?: (ecarte: boolean) => void }

/** Même choix dans le catalogue et sur la fiche d'un exercice programmé. */
export function ChoixExercice({ e, d, changerPerso, exclusion }: ChoixProps) {
  const favori = e.preference === 'favori', ecarte = e.preference === 'ecarte'
  const choisir = (choix: PreferenceExercice) => {
    changerPerso(changerPreference(d.perso, e, choix)).then(() => {
      if (choix === 'ecarte') exclusion?.(!ecarte)
    }).catch(() => {}) // l’app signale l’erreur et recharge la fiche
  }
  return (
    <div className="choix-exo" role="group" aria-label="Mes préférences">
      <button type="button" aria-pressed={favori} disabled={ecarte} onClick={() => choisir('favori')}><Icone n="merci" />Favori</button>
      <button type="button" onClick={() => choisir('ecarte')}><Icone n={ecarte ? 'retour' : 'moins'} /><span>{ecarte ? 'Réintégrer' : 'Écarter des suggestions'}</span></button>
      {ecarte && <p role="status">Écarté des suggestions. Tes séances restent inchangées.</p>}
    </div>
  )
}

/** Le mouvement en boucle, avant de choisir un exercice ou de le faire. Le dessin s'affiche tout de suite, la 3D le remplace. Aucun son. */
export function Apercu({ e, d, fermer, pied, changerPreferences, renommer, changerPerso, exclusion }: ChoixProps & { fermer: string; pied?: ReactNode; changerPreferences: (p: Preferences) => void; renommer: (id: string, nom: string) => void }) {
  const depart = useRef(performance.now())
  const femme = d.profil?.personnage === 'femme', look = lookDe(maTenue(d), d.profil?.personnage ?? 'homme'), id = mouvement(e.id)
  const lire = (): Etat3D => ({ id: id!, suivant: id, perso: femme ? 'f' : 'h', phase: 'serie', t: (performance.now() - depart.current) / 1000, reste: 0, tempo: TEMPO_APERCU, look })
  const dessin = <div className="dessin-seul"><Dessin id={e.id} taille="grand" /></div>
  const muscles = e.muscles.map((m) => nomMuscle(m, e.precis))
  const aide = e.aide.map((m) => nomMuscle(m, e.precisAide))
  const materiel = texteMaterielExercice(e)
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <Feuille titre={e.nom} bouton="Fermer" fermer={fermer} pied={e.preference === 'ecarte' ? undefined : pied} renommer={(x) => renommer(e.id, x)} origine={nomDOrigine(e.id)}>
      {id && <div className="apercu">
        {!calme ? <Salle3D lire={lire} nom={e.nom} attente={dessin} couleurs={d.preferences.couleurs} basculer={() => changerPreferences({ ...d.preferences, couleurs: !d.preferences.couleurs })} /> : <div className="salle3d">{dessin}</div>}
      </div>}
      <ChoixExercice e={e} d={d} changerPerso={changerPerso} exclusion={exclusion} />
      <dl className="fiche">
        {muscles.length > 0 && <div><dt>Cible</dt><dd>{muscles.join(', ')}</dd></div>}
        {aide.length > 0 && <div><dt>En appui</dt><dd>{aide.join(', ')}</dd></div>}
        {materiel && <div><dt>Matériel</dt><dd>{materiel}</dd></div>}
      </dl>
      {e.consigne && <p className="consigne">{e.consigne}</p>}
    </Feuille>
  )
}
