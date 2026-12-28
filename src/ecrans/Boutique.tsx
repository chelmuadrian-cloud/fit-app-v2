import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { acheter, decor, ETOILES, etoiles, HABITS, OBJETS, POINTS, porter, possede, solde, totalGagne, type Article, type Boutique as Achats, type Habit } from '../donnees/boutique'
import { PREFIXE } from '../identite'
import { ouvrirScene } from '../scene3d'
import { Ecran, Feuille, Icone, Segments } from './Cadre'

const BASE = import.meta.env.BASE_URL
/** À changer quand la 3D de la salle change : les images gardées sont alors refaites. */
const VERSION_IMAGE = 4
const n = (x: number) => x.toLocaleString('fr-CH')
export const texteEtoiles = (k: number) => `${k} étoile${k > 1 ? 's' : ''} sur 5`

/** Le niveau de la salle. Il ne redescend jamais. */
export function Etoiles({ historique }: { historique: Donnees['historique'] }) {
  const total = totalGagne(historique), k = etoiles(total)
  return (
    <span className="etoiles" role="img" aria-label={texteEtoiles(k)}>
      {[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24" className={i <= k ? 'pleine' : ''}><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" /></svg>)}
    </span>
  )
}

/** L'image livrée avec l'app : sans profil la salle seule, sinon le personnage choisi, en tenue noire. */
export const imageDepart = (d: Donnees) => `${BASE}salle-${d.profil ? d.profil.personnage : 'vide'}.webp`

const TOURNE = `${PREFIXE}tourne`
const dejaTourne = () => { try { return localStorage.getItem(TOURNE) === '1' } catch { return false } }
const noterTourne = () => { try { localStorage.setItem(TOURNE, '1') } catch { /* sans importance */ } }
const cadrage = (i: HTMLImageElement | null): [number, number] => {
  const [x, y] = (i ? getComputedStyle(i).objectPosition : '45% 20%').split(' ').map((v) => parseFloat(v) / 100)
  return [x || 0, y || 0]
}

/** La salle en image. La 3D ne travaille qu'après un achat ; l'image est ensuite gardée sur le téléphone. */
export function VueSalle({ d, ecrire }: { d: Donnees; ecrire: (x: Ecriture) => void }) {
  const x = decor(d.boutique)
  const perso = d.profil?.personnage === 'femme' ? 'f' : 'h'
  const vide = d.boutique.achats.length === 0
  const cle = JSON.stringify([VERSION_IMAGE, perso, x])
  const [echec, setEchec] = useState('')
  const aJour = vide || d.photo?.cle === cle
  useEffect(() => {
    if (aJour || echec === cle) return
    let parti = false
    // plusieurs achats à la suite ne donnent qu'une image
    new Promise((ok) => setTimeout(ok, 700))
      .then(() => (parti ? null : ouvrirScene()))
      .then((s) => (parti || !s ? '' : s.photo({ perso, ...x }, 1100, 900)))
      .then((image) => { if (!parti && image) ecrire({ photo: { cle, image } }) })
      .catch((e) => {
        console.warn('fit-app : image de la salle impossible', e)
        if (!parti) setEchec(cle)
      })
    return () => { parti = true }
  }, [cle, aJour, echec])
  const image = vide || !d.photo ? imageDepart(d) : d.photo.image

  // l'image s'affiche tout de suite ; la 3D la remplace dès qu'elle est prête, au même cadrage
  const hote = useRef<HTMLDivElement>(null), img = useRef<HTMLImageElement>(null)
  const tenue = useRef({ perso, ...x } as const)
  tenue.current = { perso, ...x }
  const salle = useRef<{ rafraichir: () => void } | null>(null)
  const [vivante, setVivante] = useState(false)
  const [aide, setAide] = useState(() => !dejaTourne())
  const profil = !!d.profil
  useEffect(() => {
    if (!profil) return
    let parti = false, fermer = () => {}
    const t = setTimeout(() => {
      ouvrirScene().then(async (s) => {
        await s.textures()
        if (parti || !hote.current) return
        const cadre = Object.assign(hote.current, { cadrage: () => cadrage(img.current) })
        const v = s.tourner(cadre, () => tenue.current, () => { setAide(false); noterTourne() })
        fermer = v.arreter
        salle.current = v
        // l'autre personnage charge ses propres images de peau et de cheveux : on ne montre la 3D qu'une fois complète
        await s.textures()
        if (parti) return
        v.rafraichir()
        setVivante(true)
      }).catch((e) => console.warn('fit-app : la salle reste en image', e))
    }, 400)
    return () => {
      parti = true
      clearTimeout(t)
      fermer()
      salle.current = null
    }
  }, [profil])
  useEffect(() => { salle.current?.rafraichir() }, [cle])
  return (
    <div className="salle">
      <div ref={hote} className={`tourne ${vivante ? 'vivante' : ''}`} {...(vivante && { role: 'group', tabIndex: 0, 'aria-label': 'Ta salle en 3D. Flèches gauche et droite pour tourner.' })}>
      <img ref={img} draggable={false} src={image} alt={vide ? d.profil ? 'Ta salle, encore vide, avec ton personnage' : 'Une salle vide' : `Ta salle avec : ${[...OBJETS.filter((o) => possede(d.boutique, o.id)).map((o) => o.nom.toLowerCase()), 'ton personnage'].join(', ')}`} />
      </div>
      {vivante && aide && <p className="glisse" aria-hidden="true">Glisse pour tourner</p>}
      {!aJour && <p role="status">{echec === cle ? 'Image non refaite. Tes achats sont gardés.' : 'Installation…'}</p>}
    </div>
  )
}

const RAYONS = [['salle', 'Salle'], ['haut', 'Haut'], ['bas', 'Bas']] as const

/** La salle reste visible en haut : on voit tout de suite ce qu'on achète. */
export function Boutique({ d, page, ecrire }: { d: Donnees; page?: string; ecrire: (x: Ecriture, annulable?: { texte: string; refaire?: Ecriture }) => void }) {
  const [rayon, setRayon] = useState<(typeof RAYONS)[number][0]>('salle')
  const b = d.boutique, points = solde(d.historique, b)
  const changer = (suite: Achats, texte?: string) => suite !== b && ecrire({ boutique: suite }, texte ? { texte, refaire: { boutique: b } } : undefined)
  const article = (x: Article, nom: string, image: ReactNode, fini: ReactNode) => {
    const a = possede(b, x.id), manque = x.prix - points
    return (
      <li key={x.id}>
        {image}
        <b>{nom}</b>
        {a ? fini : <button className="prix" disabled={manque > 0} aria-label={`Acheter ${nom} pour ${x.prix} points`} onClick={() => changer(acheter(b, x, d.historique, Date.now()), `${nom}\u00a0: acheté.`)}>{n(x.prix)}</button>}
      </li>
    )
  }
  return (
    <>
      <Ecran fixe titre="Boutique" retour="salle" classe="magasin" action={<a className="points" href="#/salle/boutique/points" aria-label={`${points} points. Comment en gagner`}>{n(points)}<Icone n="info" /></a>}
        entete={<><VueSalle d={d} ecrire={ecrire} /><Segments nom="Rayon" valeur={rayon} choix={RAYONS} choisir={setRayon} /></>}>
        <div className="cadre defile" key={rayon}><ul className="articles">
          {rayon === 'salle'
            ? OBJETS.map((x) => article(x, x.nom, <img src={`${BASE}boutique/${x.id}.webp`} alt="" width="56" height="56" />, <span className="acquis"><Icone n="fait" />Installé</span>))
            : HABITS.filter((x) => x.ou === rayon).map((x) => article(x, x.nom, <Vetement x={x} />, b[rayon] === x.id ? <span className="acquis"><Icone n="fait" />Porté</span> : <button className="porter" onClick={() => changer(porter(b, x))}>Porter</button>))}
        </ul></div>
      </Ecran>
      {page === 'points' && <Points d={d} />}
    </>
  )
}

function Points({ d }: { d: Donnees }) {
  const total = totalGagne(d.historique), suivante = ETOILES[etoiles(total)]
  const l: [string, number, string?][] = [['Séance', POINTS.seance, '15 min et la moitié des séries'], ['Série', POINTS.serie], ['Record', POINTS.record], ['Cardio', POINTS.cardio, '10 min'], ['Semaine tenue', POINTS.semaine]]
  return (
    <Feuille titre="Gagner des points" fermer="salle/boutique">
      <ul className="liste">
        {l.map(([nom, p, note]) => <li key={nom}><span className="ligne"><span className="deux-lignes"><b>{nom}</b>{note && <small>{note}</small>}</span><em className="gain">+{p}</em></span></li>)}
      </ul>
      <p className="petit-texte">Une séance et un cardio comptent par jour.{suivante ? ` Prochaine étoile dans ${n(suivante - total)} points.` : ''}</p>
    </Feuille>
  )
}

function Vetement({ x }: { x: Habit }) {
  return (
    <svg className="vetement" viewBox="0 0 48 48" aria-hidden="true">
      <path fill={x.couleur} d={x.ou === 'haut' ? 'M15 7c0 8 5 11 9 11s9-3 9-11l5 2c-1 7 0 11 2 14l-2 1v17H10V24l-2-1c2-3 3-7 2-14z' : 'M12 8h24l3 31-12 1-3-17-3 17-12-1z'} />
      <path className="bord" d={x.ou === 'haut' ? 'M10 41h28' : 'M12 10h24'} />
    </svg>
  )
}
