import { useEffect, useRef, useState } from 'react'
import { ouvrirScene, type Etat3D } from '../scene3d'

/** Le personnage dans la salle. lire() est appelé à chaque image et dit où en est la séance. */
export function Salle3D({ lire, nom, pret }: { lire: () => Etat3D; nom: string; pret: () => void }) {
  const cadre = useRef<HTMLDivElement>(null)
  const dernier = useRef(lire)
  dernier.current = lire
  const signaler = useRef(pret)
  signaler.current = pret
  const [etat, setEtat] = useState<'charge' | 'pret' | 'erreur'>('charge')
  useEffect(() => {
    if (etat !== 'charge') signaler.current()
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
    <div className="salle3d" ref={cadre} role="img" aria-label={`Le personnage montre : ${nom}`}>
      {etat === 'pret' && <ul className="legende" aria-label="Couleurs des muscles"><li className="vise">Muscle visé</li><li className="aide">Aide</li><li className="stabilise">Stabilise</li></ul>}
      {etat !== 'pret' && <p>{etat === 'charge' ? 'Installation de la salle…' : 'Le personnage ne s’affiche pas sur ce téléphone. Les bips et les chiffres suffisent.'}</p>}
    </div>
  )
}
