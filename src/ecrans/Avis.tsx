import { useEffect, useRef, useState } from 'react'
import { DIFFICULTES, NOTE_MAX, type Difficulte } from '../donnees/seance'
import { Feuille, Icone } from './Cadre'

const ETOILE = 'M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z'
const NIVEAUX = [1, 2, 3, 4, 5] as const
const Etoile = ({ pleine }: { pleine: boolean }) => <svg viewBox="0 0 24 24" className={pleine ? 'pleine' : ''} aria-hidden="true"><path d={ETOILE} /></svg>

/** La difficulté d'une série, à lire. */
export const Etoiles = ({ n }: { n?: Difficulte }) => (n ? <span className="etoiles petites" role="img" aria-label={`Difficulté : ${DIFFICULTES[n]}`}>{NIVEAUX.map((i) => <Etoile key={i} pleine={i <= n} />)}</span> : null)

/** La difficulté en un toucher, facultative. Toucher la même étoile l'enlève. */
export function ChoixDifficulte({ n, changer, coach }: { coach?: boolean; n?: Difficulte; changer: (x: Difficulte | undefined) => void }) {
  return (
    <div className="difficulte" role="group" aria-label="Difficulté">
      <span className="etoiles">{NIVEAUX.map((i) => <button type="button" key={i} aria-label={`Difficulté : ${DIFFICULTES[i]}`} aria-pressed={i === n} onClick={() => changer(i === n ? undefined : i)}><Etoile pleine={i <= (n ?? 0)} /></button>)}</span>
      <small className={coach ? 'aide-coach' : undefined}>{n ? DIFFICULTES[n] : 'Difficulté'}{coach && ' · Ta note aide le coach'}</small>
    </div>
  )
}

/** Une remarque sur l'exercice du jour. Elle se garde pendant qu'on écrit : « OK » ne fait que fermer. */
export function FeuilleNote({ nom, note, fermer, changer }: { nom: string; note?: string; fermer: string; changer: (x: string) => void }) {
  const [texte, setTexte] = useState(note ?? '')
  const garde = useRef({ texte, ecrit: texte, changer })
  garde.current = { ...garde.current, texte, changer }
  const garder = () => {
    const g = garde.current
    if (g.texte === g.ecrit) return
    g.ecrit = g.texte
    g.changer(g.texte)
  }
  useEffect(() => {
    const t = setTimeout(garder, 600)
    return () => clearTimeout(t)
  }, [texte])
  useEffect(() => {
    // l'app passe derrière une autre, ou le panneau se ferme : rien ne doit se perdre
    const cache = () => document.visibilityState === 'hidden' && garder()
    document.addEventListener('visibilitychange', cache)
    return () => { document.removeEventListener('visibilitychange', cache); garder() }
  }, [])
  return (
    <Feuille titre={nom} fermer={fermer}>
      <textarea className="champ-note" aria-label="Note" placeholder="Un réglage, une sensation, un point à revoir" rows={4} maxLength={NOTE_MAX} value={texte} onChange={(x) => setTexte(x.target.value)} />
    </Feuille>
  )
}

/** Le bouton qui ouvre la note. Turquoise quand il y en a une. */
export const BoutonNote = ({ note, onClick }: { note?: string; onClick: () => void }) => <button type="button" className={`bouton-note ${note ? 'oui' : ''}`} aria-label={note ? 'Lire la note' : 'Ajouter une note'} onClick={onClick}><Icone n="note" />Note</button>
