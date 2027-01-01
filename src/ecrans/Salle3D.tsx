import { useEffect, useRef, useState, type ReactNode } from 'react'
import { densiteAdaptative, modeGraphique, ouvrirScene, type Etat3D } from '../scene3d'

// Après une perte de contexte ou des blocages répétés, ne pas relancer le même
// moteur à chaque exercice. Le prochain démarrage essaiera à nouveau.
let garderDessin = false

/**
 * Le personnage dans la salle. lire() est appelé à chaque image et dit où en est la séance.
 * attente : ce qui se montre avant la 3D, ou à sa place si elle ne marche pas. couleurs, basculer : les muscles en couleur, et la légende qui les cache ou les remet.
 */
export function Salle3D({ lire, nom, attente, couleurs, basculer }: { lire: () => Etat3D; nom: string; attente: ReactNode; couleurs: boolean; basculer: () => void }) {
  const cadre = useRef<HTMLDivElement>(null)
  const dernier = useRef(lire)
  dernier.current = () => ({ ...lire(), couleurs })
  const [pret, montrer] = useState(false)
  useEffect(() => {
    if (garderDessin) return
    let actif = true
    let fermer = () => {}
    const arreter = () => {
      actif = false
      fermer()
    }
    const repli = () => {
      if (!actif) return
      garderDessin = true
      arreter()
      montrer(false)
    }
    const installer = async () => {
      const mode = modeGraphique()
      if (mode === 'image') return
      const s = await ouvrirScene()
      if (!actif) return
      s.canvas.addEventListener('webglcontextlost', repli)
      fermer = () => {
        s.canvas.removeEventListener('webglcontextlost', repli)
        s.arreter()
      }
      cadre.current!.append(s.canvas)
      s.montrer(() => dernier.current(), densiteAdaptative(mode === 'leger', window.devicePixelRatio), repli)
      await s.textures()
      if (actif) montrer(true)
    }
    // Afficher commandes, chronomètre et dessin avant de préparer la salle.
    let delai: ReturnType<typeof setTimeout> | undefined
    const image = requestAnimationFrame(() => {
      delai = setTimeout(() => installer().catch(() => {
        if (actif) arreter() // absence d'un fichier hors ligne, réessayer à la prochaine ouverture
      }), 0)
    })
    return () => {
      cancelAnimationFrame(image)
      clearTimeout(delai)
      if (actif) arreter()
    }
  }, [])
  return (
    <div className="salle3d">
      <div role="img" aria-label={`Exercice : ${nom}`}>
        <div ref={cadre} className={pret ? 'toile' : 'toile cachee'} />
        {!pret && attente}
      </div>
      {pret && <Legende oui={couleurs} basculer={basculer} />}
    </div>
  )
}

/**
 * Ce que veulent dire les couleurs. On la touche : les trois pastilles se réunissent en une seule, il reste « Muscles », et le corps perd ses couleurs. On retouche : tout revient.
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
