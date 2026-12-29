/**
 * Enlever par une touche longue : le doigt reste appuyé, la ligne glisse, un X rouge apparaît, puis une petite fenêtre demande de confirmer.
 * Ce qui est ouvert est dans l'adresse (…/enlever/ID, puis …/enlever/ID/oui) : le retour du téléphone referme donc tout.
 * C'est un raccourci : les autres chemins pour enlever restent en place, pour qui ne peut pas faire ce geste.
 */
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { aller, remplacerPar, retour } from '../navigation'
import { Icone } from './Cadre'

/** Une demi-seconde, sans bouger de plus de 10 points : au-delà, c'est un défilement. */
export const APPUI = { ms: 500, bouge: 10 }
/** Après l'ouverture de la fenêtre, un second toucher trop rapide ne compte pas. */
const DOUBLE_TOUCHER = 400

export type AEnlever = { id: string; sur: boolean } | null
/** La suite de l'adresse, à partir du mot « enlever ». */
export const lireEnlever = (page: (string | undefined)[]): AEnlever => (page[0] === 'enlever' && page[1] ? { id: page[1], sur: page[2] === 'oui' } : null)

/** Une ligne de liste. base : l'écran où l'on est. ouvert : ce que dit l'adresse. */
export function LigneEnlevable({ id, nom, base, ouvert, classe = '', en: Element = 'li', children }: { id: string; nom: string; base: string; ouvert: AEnlever; classe?: string; en?: 'li' | 'div'; children: ReactNode }) {
  const appui = useRef<{ x: number; y: number; t: ReturnType<typeof setTimeout> } | null>(null)
  /** Le geste a ouvert la ligne : relâcher ne doit rien ouvrir d'autre. */
  const avaler = useRef(false)
  const ouverte = ouvert?.id === id
  const lacher = () => { if (appui.current) clearTimeout(appui.current.t); appui.current = null }
  useEffect(() => lacher, [])
  const poser = (e: PointerEvent) => {
    avaler.current = false
    lacher()
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('.enleve')) return
    appui.current = { x: e.clientX, y: e.clientY, t: setTimeout(() => { appui.current = null; avaler.current = true; aller(`${base}/enlever/${id}`) }, APPUI.ms) }
  }
  const bouger = (e: PointerEvent) => { const a = appui.current; if (a && Math.hypot(e.clientX - a.x, e.clientY - a.y) > APPUI.bouge) lacher() }
  return (
    <Element className={`enlevable ${classe} ${ouverte ? 'ouverte' : ''}`} onPointerDown={poser} onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher}
      onContextMenu={(e) => { if ((e.nativeEvent as unknown as { pointerType?: string }).pointerType !== 'mouse') e.preventDefault() }}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => { if (!avaler.current) return; avaler.current = false; e.preventDefault(); e.stopPropagation() }}>
      {children}
      {ouverte && <button type="button" className="enleve" aria-label={`Enlever ${nom}`} onClick={() => remplacerPar(`${base}/enlever/${id}/oui`)}><i><Icone n="croix" /></i></button>}
    </Element>
  )
}

/** À poser une fois à côté de la liste. nom : ce qu'on enlève, absent si l'adresse ne désigne plus rien. */
export function Enlever({ ouvert, base, nom, enlever }: { ouvert: AEnlever; base: string; nom: string | undefined; enlever: () => void }) {
  if (!ouvert || nom === undefined) return null
  return ouvert.sur ? <Confirmer nom={nom} fermer={() => retour(base)} enlever={enlever} /> : <Refermer key={ouvert.id} base={base} />
}

/** Toucher ailleurs ou défiler referme la ligne, et ne fait que ça. */
function Refermer({ base }: { base: string }) {
  useEffect(() => {
    let parti = false
    const fermer = () => { if (!parti) { parti = true; retour(base) } }
    const avaler = (e: Event) => { e.preventDefault(); e.stopPropagation(); finir() }
    // le clic de ce toucher arrive juste après ; un défilement n'en donne pas, le toucher suivant remet donc tout à zéro
    const finir = () => { removeEventListener('click', avaler, true); removeEventListener('pointerdown', finir, true) }
    const toucher = (e: Event) => {
      if (parti || (e.target as Element).closest?.('.enleve')) return
      addEventListener('click', avaler, true)
      setTimeout(() => addEventListener('pointerdown', finir, true))
      fermer()
    }
    document.addEventListener('pointerdown', toucher, true)
    document.addEventListener('scroll', fermer, true)
    return () => { document.removeEventListener('pointerdown', toucher, true); document.removeEventListener('scroll', fermer, true) }
  }, [base])
  return null
}

/** La petite fenêtre. « Enlever » est à droite, le X qu'on vient de toucher est à gauche : un double toucher ne confirme pas. */
function Confirmer({ nom, fermer, enlever }: { nom: string; fermer: () => void; enlever: () => void }) {
  const f = useRef<HTMLDialogElement>(null), depuis = useRef(0), fini = useRef(false)
  useEffect(() => {
    const x = f.current!
    depuis.current = performance.now()
    fini.current = false
    if (!x.open) x.showModal()
    return () => { fini.current = true; x.close() }
  }, [])
  const une = (faire: () => void, presse = true) => () => {
    if (fini.current || (presse && performance.now() - depuis.current < DOUBLE_TOUCHER)) return
    fini.current = true
    faire()
  }
  const titre = `Enlever «\u00a0${nom}\u00a0»\u00a0?`
  return (
    <dialog ref={f} className="fenetre" aria-label={titre} onCancel={(e) => { e.preventDefault(); une(fermer, false)() }} onClose={une(fermer, false)} onClick={(e) => { if (e.target === f.current) une(fermer)() }}>
      <div>
        <h2>{titre}</h2>
        <div className="deux">
          <button type="button" className="secondaire" onClick={une(fermer)}>Annuler</button>
          <button type="button" className="secondaire rouge" onClick={une(enlever)}><Icone n="croix" />Enlever</button>
        </div>
      </div>
    </dialog>
  )
}
