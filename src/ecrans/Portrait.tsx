import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DECOR, decorDe, dejaLa, dessiner, type Demande, type Look, type Ou } from '../atelier'

/** Un cadrage : le centre et la largeur du morceau de décor, en points du décor. */
export type Cadrage = { x: number; y: number; l: number; hauteurMin?: number }
export const CADRAGES = {
  corps: { x: 600, y: 640, l: 1200 },
  plein: { x: 600, y: 705, l: 1200, hauteurMin: 1000 },
} satisfies Record<string, Cadrage>

/** Visages debout de la rangée. Les yeux tombent à 40 % du rond, quelle que
 * soit la stature. Les trois distances de caméra viennent de 3d/atelier.js. */
export function cadrageVisage(perso: Look['perso'], lieu: Ou['lieu']): Cadrage {
  const f = perso === 'f'
  const x = f ? 596 : 592
  if (lieu === 'salle') return { x, y: f ? 477 : 421, l: f ? 212 : 240 }
  if (lieu === 'velo') return { x, y: f ? 491 : 440, l: f ? 194 : 218 }
  return { x, y: f ? 471 : 416, l: f ? 216 : 244 }
}

/** Le morceau de décor qui remplit une boîte, sans jamais sortir de l'image. */
export function morceau(c: Cadrage, l: number, h: number): [number, number, number, number] {
  let L = Math.min(c.l, DECOR.l), H = (L * h) / l
  if (H > DECOR.h) { H = DECOR.h; L = (H * l) / h }
  const borne = (v: number, max: number) => Math.max(0, Math.min(max, v))
  // dans une boîte basse, on coupe les pieds plutôt que la tête
  const y = c.l === DECOR.l ? Math.min(c.y - H / 2, 246) : c.y - H / 2
  return [borne(c.x - L / 2, DECOR.l - L), borne(y, DECOR.h - H), L, H]
}

/** Le décor remplit le cadre. La silhouette reste entière en boutique, même sur un écran court. */
export function cadrePortrait(cadrage: Cadrage, largeur: number, hauteur: number, densite: number) {
  const decor = morceau(cadrage, largeur, hauteur)
  const h = Math.max(decor[3], cadrage.hauteurMin ?? 0)
  const rect: Demande['rect'] = h === decor[3] ? decor : [decor[0], cadrage.y - h / 2, decor[2], h]
  const l = hauteur * rect[2] / h
  const px = Math.min(2.6, densite, Math.sqrt(700000 / (l * hauteur)))
  return { decor, sujet: { rect, l: Math.round(l * px), h: Math.round(hauteur * px) } }
}

/** Une personne dans son décor. Le décor est livré avec l'app ; la personne se dessine une fois, puis l'image est gardée. */
export function Portrait({ ou, look, materiel, cadrage = CADRAGES.corps, studio, apres, nom, siErreur, children }: { ou: Ou; look: Look; materiel: string[]; cadrage?: Cadrage; studio?: 'silhouette'; apres?: boolean; nom: string; siErreur?: () => void; children?: ReactNode }) {
  const boite = useRef<HTMLDivElement>(null)
  const [taille, setTaille] = useState<[number, number] | null>(null)
  useEffect(() => {
    const b = boite.current!, lire = () => { const l = b.clientWidth, h = b.clientHeight; if (l > 40 && h > 40) setTaille((t) => (t && Math.abs(t[0] - l) < 2 && Math.abs(t[1] - h) < 2 ? t : [l, h])) }
    const o = new ResizeObserver(lire)
    // Dans une longue rangée, ne pas mettre les visages hors champ dans
    // la file 3D. Commencer une vignette avant le bord du défilement.
    if (apres && typeof IntersectionObserver !== 'undefined') {
      const entree = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return
        entree.disconnect()
        o.observe(b)
      }, { root: b.closest('.rangee'), rootMargin: '0px 60px' })
      entree.observe(b)
      return () => { entree.disconnect(); o.disconnect() }
    }
    lire()
    o.observe(b)
    return () => o.disconnect()
  }, [apres])
  const vue = taille && cadrePortrait(cadrage, taille[0], taille[1], Math.max(studio ? 1.6 : 1, window.devicePixelRatio || 1))
  const rect = vue?.decor
  // Les petits ronds de 52 px sont déjà calculés à la densité de l'écran.
  const demande: Demande | null = vue && { ...ou, look, materiel, studio, ...vue.sujet, n: studio ? 10 : apres ? 4 : 8 }
  const cle = JSON.stringify(demande)
  const cadre = JSON.stringify([ou.lieu, vue?.sujet.rect, studio])
  const [image, setImage] = useState<{ url: string; cadre: string } | null>(null)
  const [etat, setEtat] = useState<'' | 'attend' | 'erreur'>('')
  useEffect(() => {
    if (!demande) return
    const la = dejaLa(demande)
    if (la) { setImage({ url: la, cadre }); setEtat(''); return }
    let actif = true, termine = false, provisoire = ''
    // Deux des huit passages suffisent pour une première image. Seul le rendu
    // complet entre dans le cache et il reste prioritaire si le décodage tarde.
    const apercu = !image && !studio && !apres ? (toile: HTMLCanvasElement) => {
      if (actif) toile.toBlob((b) => {
        if (!actif || termine || !b) return
        provisoire = URL.createObjectURL(b)
        setImage({ url: provisoire, cadre })
      }, 'image/webp', 0.9)
    } : undefined
    const charger = () => {
      setEtat('attend')
      dessiner(demande, () => actif, apres, apercu)
        .then((url) => { if (url && actif) { termine = true; setImage({ url, cadre }); setEtat('') } })
        .catch((e) => { if (actif) { console.warn('fit-app : portrait impossible', e); setEtat('erreur'); siErreur?.() } })
    }
    // Premier portrait immédiat. Regrouper les changements rapides de tenue ou de couleur.
    const delai = image ? setTimeout(charger, 60) : undefined
    if (!image) charger()
    return () => { actif = false; clearTimeout(delai); if (provisoire) URL.revokeObjectURL(provisoire) }
  }, [cle, apres])
  const s = rect && taille ? taille[0] / rect[2] : 0
  // l'ancienne image reste pendant que la nouvelle se dessine, sauf si le cadre a changé
  const montree = image?.cadre === cadre ? image : null
  return (
    <div className={studio ? 'portrait studio' : 'portrait'} role={children ? 'group' : 'img'} aria-label={nom} aria-busy={etat === 'attend'}>
      <div className="cadre-photo" ref={boite}>
        {!studio && rect && <img className="decor" src={decorDe(ou.lieu)} alt="" draggable={false} style={{ width: DECOR.l * s, height: DECOR.h * s, left: -rect[0] * s, top: -rect[1] * s }} />}
        {montree && <img className="moi" key={montree.url} src={montree.url} alt="" draggable={false} />}
        {!montree && etat === 'attend' && <i className="attend" aria-hidden="true" />}
        {etat === 'erreur' && <p role="status">Ton personnage ne s’affiche pas sur ce téléphone.</p>}
      </div>
      {children}
    </div>
  )
}
