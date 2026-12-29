import { useRef, type ReactNode } from 'react'
import { lookDe, maTenue } from '../atelier'
import { placeDessin } from '../dessins'
import type { Donnees } from '../donnees/base'
import { nomDOrigine, nomMuscle, texteMaterielExercice, type Exercice } from '../donnees/exercices'
import { TEMPO_APERCU, type Preferences } from '../donnees/seance'
import { mouvement, type Etat3D } from '../scene3d'
import { Feuille, Icone } from './Cadre'
import { Dessin } from './Dessin'
import { Salle3D } from './Salle3D'

/** Un exercice créé par la personne n'a pas de mouvement : ni repère, ni aperçu. */
export const aUnApercu = (exercice: string) => !!mouvement(exercice) && !!placeDessin(exercice)

/** Le dessin rond qui se touche, avec son repère « lecture ». */
export const VoirDessin = ({ e, vers, taille = '' }: { e: Pick<Exercice, 'id' | 'nom'>; vers: string; taille?: 'grand' | '' }) => (
  <a className={`voir ${taille}`} href={`#/${vers}`} aria-label={`Voir le mouvement : ${e.nom}`}><Dessin id={e.id} taille={taille} /><i aria-hidden="true"><Icone n="jouer" /></i></a>
)

/** Le mouvement en boucle, avant de choisir un exercice ou de le faire. Le dessin s'affiche tout de suite, la 3D le remplace. Aucun son. */
export function Apercu({ e, d, fermer, pied, changerPreferences, renommer }: { e: Exercice; d: Donnees; fermer: string; pied?: ReactNode; changerPreferences: (p: Preferences) => void; renommer: (id: string, nom: string) => void }) {
  const depart = useRef(performance.now())
  const femme = d.profil?.personnage === 'femme', look = lookDe(maTenue(d), d.profil?.personnage ?? 'homme'), id = mouvement(e.id)
  const lire = (): Etat3D => ({ id: id!, suivant: id, perso: femme ? 'f' : 'h', phase: 'serie', t: (performance.now() - depart.current) / 1000, reste: 0, tempo: TEMPO_APERCU, look })
  const dessin = <div className="dessin-seul"><Dessin id={e.id} taille="grand" /></div>
  const muscles = [...new Set([...e.muscles, ...e.aide])].map((m) => nomMuscle(m, [...e.precis, ...e.precisAide])), materiel = texteMaterielExercice(e)
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <Feuille titre={e.nom} bouton="Fermer" fermer={fermer} pied={pied} renommer={(x) => renommer(e.id, x)} origine={nomDOrigine(e.id)}>
      <div className="apercu">
        {id && !calme ? <Salle3D lire={lire} nom={e.nom} attente={dessin} couleurs={d.preferences.couleurs} basculer={() => changerPreferences({ ...d.preferences, couleurs: !d.preferences.couleurs })} /> : <div className="salle3d">{dessin}</div>}
      </div>
      <dl className="fiche">
        {muscles.length > 0 && <div><dt>Muscles</dt><dd>{muscles.join(', ')}</dd></div>}
        {materiel && <div><dt>Matériel</dt><dd>{materiel}</dd></div>}
      </dl>
      {e.consigne && <p className="consigne">{e.consigne}</p>}
    </Feuille>
  )
}
