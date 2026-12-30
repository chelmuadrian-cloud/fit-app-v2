import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DECOR, decorDe, dejaLa, dessiner, type Demande, type Look, type Ou, type PlanStudio } from '../atelier'
import { Feuille, Icone } from './Cadre'

/** Un cadrage : le centre et la largeur du morceau de décor, en points du décor. */
export type Cadrage = { x: number; y: number; l: number }
export const CADRAGES = {
  corps: { x: 600, y: 640, l: 1200 },
  plein: { x: 600, y: 705, l: 1200 },
  haut: { x: 600, y: 590, l: 720 },
  tete: { x: 600, y: 420, l: 420 },
  bas: { x: 600, y: 900, l: 640 },
  visage: { x: 600, y: 432, l: 260 },
} satisfies Record<string, Cadrage>

/** Le morceau de décor qui remplit une boîte, sans jamais sortir de l'image. */
export function morceau(c: Cadrage, l: number, h: number): [number, number, number, number] {
  let L = Math.min(c.l, DECOR.l), H = (L * h) / l
  if (H > DECOR.h) { H = DECOR.h; L = (H * l) / h }
  const borne = (v: number, max: number) => Math.max(0, Math.min(max, v))
  // dans une boîte basse, on coupe les pieds plutôt que la tête
  const y = c.l === DECOR.l ? Math.min(c.y - H / 2, 246) : c.y - H / 2
  return [borne(c.x - L / 2, DECOR.l - L), borne(y, DECOR.h - H), L, H]
}

/** Une personne dans son décor. Le décor est livré avec l'app ; la personne se dessine une fois, puis l'image est gardée. */
export function Portrait({ ou, look, materiel, cadrage = CADRAGES.corps, dos, studio, apres, nom, children }: { ou: Ou; look: Look; materiel: string[]; cadrage?: Cadrage; dos?: boolean; studio?: PlanStudio; apres?: boolean; nom: string; children?: ReactNode }) {
  const boite = useRef<HTMLDivElement>(null)
  const [taille, setTaille] = useState<[number, number] | null>(null)
  useEffect(() => {
    const b = boite.current!, lire = () => { const l = b.clientWidth, h = b.clientHeight; if (l > 40 && h > 40) setTaille((t) => (t && Math.abs(t[0] - l) < 2 && Math.abs(t[1] - h) < 2 ? t : [l, h])) }
    lire()
    const o = new ResizeObserver(lire)
    o.observe(b)
    return () => o.disconnect()
  }, [])
  const rect = taille && morceau(cadrage, taille[0], taille[1])
  // Une image nette même sur PC, avec un budget de pixels pour les grandes dalles.
  const px = studio && taille ? Math.min(2.6, Math.max(1.6, window.devicePixelRatio || 1), Math.sqrt(700000 / (taille[0] * taille[1]))) : Math.min(2.6, window.devicePixelRatio || 1)
  const demande: Demande | null = rect && { ...ou, look, materiel, studio, rect, l: Math.round(taille[0] * px), h: Math.round(taille[1] * px), ...(dos && { dos }) }
  const cle = JSON.stringify(demande)
  const [image, setImage] = useState<{ cle: string; url: string; rect: string } | null>(null)
  const [etat, setEtat] = useState<'' | 'attend' | 'erreur'>('')
  const encore = useRef(cle)
  useEffect(() => {
    encore.current = cle
    if (!demande) return
    const la = dejaLa(demande), r = JSON.stringify([demande.lieu, rect, studio])
    if (la) { setImage({ cle, url: la, rect: r }); setEtat(''); return }
    // plusieurs choix à la suite ne donnent qu'une image
    const t = setTimeout(() => {
      setEtat('attend')
      dessiner(demande, () => encore.current === cle, apres)
        .then((url) => { if (url && encore.current === cle) { setImage({ cle, url, rect: r }); setEtat('') } })
        .catch((e) => { console.warn('fit-app : portrait impossible', e); if (encore.current === cle) setEtat('erreur') })
    }, 60)
    return () => clearTimeout(t)
  }, [cle])
  useEffect(() => () => { encore.current = '' }, [])
  const s = rect && taille ? taille[0] / rect[2] : 0
  // l'ancienne image reste pendant que la nouvelle se dessine, sauf si le cadre a changé
  const montree = image && rect && image.rect === JSON.stringify([ou.lieu, rect, studio]) ? image : null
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

/** Les commandes de vue restent locales. Un changement de vue ne modifie jamais la tenue. */
export function Essayage({ plan, look, nom, deDos = false, children }: { plan: PlanStudio; look: Look; nom: string; deDos?: boolean; children?: ReactNode }) {
  const [dos, retourner] = useState(deDos)
  const [agrandi, agrandir] = useState(false)
  const [detail, rapprocher] = useState(false)
  // Ne pas relancer le rendu de la miniature masquée quand on retourne le grand modèle.
  const [dosApercu, tournerApercu] = useState(false)
  const vue = (grand: boolean, deDos: boolean) => (
    <Portrait ou={{ lieu: 'salle', geste: 'droit' }} look={look} materiel={[]} studio={grand && !detail ? 'silhouette' : plan} dos={deDos} nom={nom + (deDos ? ', de dos' : ', de face')}>
      <button type="button" className="tourner-modele" onClick={() => grand ? tournerApercu(!deDos) : retourner(!deDos)}><Icone n="echange" />{deDos ? 'Face' : 'Dos'}</button>
      {grand
        ? plan !== 'silhouette' && <button type="button" className="plan-modele" onClick={() => rapprocher(!detail)}>{detail ? 'En pied' : 'Détail'}</button>
        : <button type="button" className="plan-modele" onClick={() => { rapprocher(false); tournerApercu(dos); agrandir(true) }}><Icone n="plein" />{plan === 'silhouette' ? 'Agrandir' : 'En pied'}</button>}
      {!grand && children}
    </Portrait>
  )
  return (
    <>
      {vue(false, dos)}
      {agrandi && <Feuille titre="Aperçu" bouton="Fermer" fermer={() => agrandir(false)}>{vue(true, dosApercu)}</Feuille>}
    </>
  )
}
