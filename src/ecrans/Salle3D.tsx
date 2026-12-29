import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ouvrirScene, type Etat3D } from '../scene3d'

/**
 * Le personnage dans la salle. lire() est appelé à chaque image et dit où en est la séance.
 * attente : ce qui se montre avant la 3D, ou à sa place si elle ne marche pas. couleurs, basculer : les muscles en couleur, et la légende qui les cache ou les remet.
 */
export function Salle3D({ lire, nom, pret, attente, couleurs, basculer }: { lire: () => Etat3D; nom: string; pret?: () => void; attente?: ReactNode; couleurs: boolean; basculer: () => void }) {
  const cadre = useRef<HTMLDivElement>(null)
  const dernier = useRef(lire)
  dernier.current = () => ({ ...lire(), couleurs })
  const signaler = useRef(pret)
  signaler.current = pret
  const [etat, setEtat] = useState<'charge' | 'pret' | 'erreur'>('charge')
  useEffect(() => {
    if (etat !== 'charge') signaler.current?.()
  }, [etat])
  useEffect(() => {
    let parti = false
    let fermer = () => {}
    ouvrirScene().then(async (s) => {
      if (parti) return
      cadre.current!.append(s.canvas)
      s.montrer(() => dernier.current())
      fermer = s.arreter
      await s.textures()
      if (!parti) setEtat('pret')
    }).catch((e) => {
      console.warn('fit-app : 3D indisponible', e)
      if (!parti) setEtat('erreur')
    })
    return () => {
      parti = true
      fermer()
    }
  }, [])
  return (
    <div className="salle3d">
      <div ref={cadre} className={attente && etat !== 'pret' ? 'toile cachee' : 'toile'} role="img" aria-label={`Le personnage montre : ${nom}`} />
      {etat === 'pret' && <Legende oui={couleurs} basculer={basculer} />}
      {etat !== 'pret' && (attente ?? <p>{etat === 'charge' ? 'Installation de la salle…' : 'Le personnage ne s’affiche pas sur ce téléphone. Les bips et les chiffres suffisent.'}</p>)}
    </div>
  )
}

/**
 * Ce que veulent dire les couleurs. On la touche : les trois pastilles se réunissent en une seule, il reste « Muscles », et le corps perd ses couleurs. On retouche : tout revient.
 * Le toucher s'arrête ici : pendant une série, toucher l'écran la termine.
 */
function Legende({ oui, basculer }: { oui: boolean; basculer: () => void }) {
  return (
    <button type="button" className={`legende-muscles ${oui ? '' : 'reunie'}`} aria-pressed={oui} aria-label="Couleurs des muscles : muscle visé, aide, stabilise" onClick={(e) => { e.stopPropagation(); basculer() }}>
      <i className="vise" /><span><b>Muscle visé</b></span>
      <i className="aide" /><span><b>Aide</b></span>
      <i className="stabilise" /><span><b>Stabilise</b></span>
      <span className="seul"><b>Muscles</b></span>
    </button>
  )
}
