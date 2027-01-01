import { useEffect } from 'react'
import { useCercle } from '../amis/cercle'
import { cleDe } from '../amis/ma-vitrine'
import { SERVEUR, useConnexion } from '../compte/client'
import type { Donnees } from '../donnees/base'
import { parDate } from '../donnees/progres'
import { ESSAI } from '../identite'
import { aller, retour } from '../navigation'
import { Etoiles } from './Boutique'
import { Icone, Segments } from './Cadre'

const ICI = 'salle/amis'

/** À droite du titre de l'accueil : moi, ou ma ville. En essai, la carte reste locale. Dans le code et les adresses, la ville s'appelle toujours « amis ». */
export function Vue({ ici, d }: { ici: 'moi' | 'amis'; d: Donnees }) {
  // l'accueil est affiché, plus rien ne presse : la ville se prépare, elle s'ouvrira d'un coup
  useEffect(() => {
    if (ici !== 'moi' || (!SERVEUR && !ESSAI)) return
    const t = setTimeout(() => { void import('../amis/images-carte').then((m) => m.preparer()).catch(() => {}) }, 2500)
    return () => clearTimeout(t)
  }, [ici])
  return SERVEUR || ESSAI
    ? <Segments nom="Qui regarder" choix={[['moi', 'Moi'], ['amis', 'Ma ville']]} valeur={ici} choisir={(x) => (x === ici ? undefined : x === 'amis' ? aller(ICI) : retour('salle'))} />
    : <Etoiles historique={d.historique} />
}

const enListe = (l: string[]) => (l.length < 2 ? l.join('') : l.length < 4 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : `${l.slice(0, 2).join(', ')} et ${l.length - 2} autres`)
/** « Léa et Sam te disent bravo », sur mon image, pour ma dernière séance. */
export function Bravos({ d }: { d: Donnees }) {
  const x = useCercle(), c = useConnexion(), derniere = parDate(d.historique)[0]
  if (!x || !derniere || x.compte !== c?.compte.id) return null
  const cle = cleDe(derniere.id), qui = [...new Set(x.recus.filter((b) => b.seance === cle).map((b) => b.surnom))]
  return qui.length ? <a className="bravos" href={`#/${ICI}`}><Icone n="bravo" /><span>{enListe(qui)} te {qui.length > 1 ? 'disent' : 'dit'} bravo</span></a> : null
}
