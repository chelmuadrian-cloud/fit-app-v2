import { useLayoutEffect, useRef, useState } from 'react'
import { aller } from '../navigation'
import type { Catalogue } from '../donnees/exercices'
import { geneDe, type Gene } from '../donnees/genes'
import { ATELIERS, changerCourse, creerHyrox, dateProposee, DIVISIONS, enDate, exerciceAtelier, joursAvant, lireDate, PALIERS, palierPropose, passerPalier, QUI, texteAvant, texteCharge, texteDateCourse, type Reponses } from '../donnees/hyrox'
import { JOURS, type Profil } from '../donnees/profil'
import type { Programme } from '../donnees/programme'
import { plusJours } from '../donnees/semaine'
import { Compteur, Ecran, Feuille, Icone, LigneCible, Segments } from './Cadre'
import type { Contexte } from './Programme'

const choix = <T extends string>(x: Record<T, string>) => Object.entries(x) as [T, string][]
const texteTotal = (a: (typeof ATELIERS)[number]) => (a.id === 'wall-balls' ? `${a.total}\u00a0fois` : `${a.total}\u00a0m`)

/** Libre ou une date, la catégorie, puis les étapes de la course avec leurs charges. */
function Course({ r, changer }: { r: Reponses; changer: (r: Reponses) => void }) {
  const t = Date.now()
  return (
    <>
      <Segments nom="Objectif" valeur={r.date === null ? 'libre' : 'date'} choix={[['libre', 'Libre'], ['date', 'Avec une date']]} choisir={(x) => changer({ ...r, date: x === 'libre' ? null : r.date ?? dateProposee(t) })} />
      {r.date !== null && (
        <label className="groupe champ-date">
          <span>Date<small>{texteAvant(joursAvant(r.date, t))}</small></span>
          <input type="date" value={r.date} min={enDate(t)} max={enDate(plusJours(t, 730))} onChange={(e) => { const d = lireDate(e.target.value); if (d) changer({ ...r, date: d }) }} />
        </label>
      )}
      <div className="deux">
        <Segments nom="Catégorie" valeur={r.qui} choix={choix(QUI)} choisir={(qui) => changer({ ...r, qui })} />
        <Segments nom="Division" valeur={r.division} choix={choix(DIVISIONS)} choisir={(division) => changer({ ...r, division })} />
      </div>
    </>
  )
}

type DesEtapes = { r: Reponses; profil: Profil; cat: Catalogue; genes: Gene[] }
/** Les 8 ateliers officiels, dans un cadre qui défile seul. À la maison, ce qui remplace chacun. */
function Etapes({ r, profil, cat, genes }: DesEtapes) {
  const pris = new Set<string>()
  return (
    <>
      <h2>Le jour J · 1 km à pied avant chaque atelier</h2>
      {geneDe(cat.get('course')!, genes)?.evite && <p className="petit-texte">Course à adapter · exclue des nouvelles propositions.</p>}
      <ol className="etapes-hyrox defile">
        {ATELIERS.map((a, i) => {
          const e = exerciceAtelier(a, profil, cat, pris, genes)
          if (e) pris.add(e.id)
          return (
            <li key={a.id}><b>{i + 1}. {cat.get(a.id)!.nom}</b><small>{[texteTotal(a), texteCharge(a, r)].filter(Boolean).join(' à ')}</small>{!e ? <small className="chez-toi">À adapter</small> : e.id !== a.id && <small className="chez-toi">Entraînement · {e.nom}</small>}</li>
          )
        })}
      </ol>
    </>
  )
}

/** Moins que ça, le cadre ne montre plus rien d'utile : un bouton le remplace. */
const CADRE_MIN = 170
/** Les ateliers prennent la place qui reste. S'il en reste trop peu, ils s'ouvrent dans un panneau. */
function EtapesOuBouton(x: DesEtapes) {
  const boite = useRef<HTMLDivElement>(null), [h, setH] = useState<number | null>(null)
  useLayoutEffect(() => {
    const b = boite.current!, lire = () => setH(b.clientHeight)
    lire()
    const o = new ResizeObserver(lire)
    o.observe(b)
    return () => o.disconnect()
  }, [])
  return (
    <div className="place-etapes" ref={boite}>
      {h !== null && (h >= CADRE_MIN ? <Etapes {...x} /> : <button type="button" className="secondaire" onClick={() => aller('programme/nouveau/hyrox/ateliers')}>Voir les 8 ateliers</button>)}
    </div>
  )
}

/** Un nouveau programme Hyrox : quelques choix, et la semaine est prête. */
export function NouvelHyrox({ profil, cat, genes, nomVoulu, noms, ajouter, ateliers }: { ateliers: boolean; genes: Gene[]; profil: Profil; cat: Catalogue; nomVoulu: string; noms: string[]; ajouter: (p: Programme) => void }) {
  const [r, setR] = useState<Reponses>({ qui: profil.personnage === 'femme' ? 'femmes' : 'hommes', division: 'open', date: null })
  const [jours, setJours] = useState(profil.jours)
  const creer = () => {
    let nom = nomVoulu || 'Hyrox'
    for (let n = 2; !nomVoulu && noms.includes(nom); n++) nom = `Hyrox ${n}`
    ajouter(creerHyrox({ ...r, nom, jours }, profil, cat, Date.now(), genes))
  }
  return (
    <>
      <Ecran fixe titre="Hyrox" retour="programme" classe="compact" pied={<button className="principal" onClick={creer}>Créer</button>}>
        <Course r={r} changer={setR} />
        <div className="groupe"><Compteur nom="Jours par semaine" texte={String(jours)} valeur={jours} min={JOURS[0]} max={JOURS[JOURS.length - 1]} pas={1} changer={(n) => setJours(n as Profil['jours'])} /></div>
        <EtapesOuBouton r={r} profil={profil} cat={cat} genes={genes} />
      </Ecran>
      {ateliers && <Feuille titre="Les 8 ateliers" bouton="Fermer" fermer="programme/nouveau/hyrox"><Etapes r={r} profil={profil} cat={cat} genes={genes} /></Feuille>}
    </>
  )
}

/** Le même réglage, plus tard. */
export function MaCourse({ prog, profil, cat, changer, d }: Contexte) {
  const h = prog.hyrox!
  return (
    <Feuille titre="Mon objectif" fermer="programme">
      <Course r={h} changer={({ qui, division, date }) => changer(changerCourse(prog, { qui, division, date }, Date.now()))} />
      <Etapes r={h} profil={profil} cat={cat} genes={d.genes} />
    </Feuille>
  )
}

/** En haut du programme : la date et le palier. Quand c'est le moment de monter, le bouton est là. */
export function EtatCourse({ prog, cat, d, racine, changer }: Contexte) {
  const h = prog.hyrox!, t = Date.now()
  const n = h.date === null ? null : joursAvant(h.date, t)
  const suite = d.encours ? null : palierPropose(h, d.historique, t)
  return (
    <>
      <a className="tuile course" href={`#/${racine}/course`}>
        <Icone n="coupe" />
        <span><b>{n === null ? 'Objectif libre' : n < 0 ? 'Date passée' : texteDateCourse(h.date!)}</b><small>{n !== null && n >= 0 ? `${texteAvant(n)} · ` : ''}palier {h.palier} sur 4</small></span>
        <Icone n="droite" />
      </a>
      {suite && (
        <div className="manque">
          <span><small>{suite.raison}</small><b>{suite.palier < h.palier ? 'Plus léger' : PALIERS[suite.palier - 1]}</b></span>
          <button className="fort" onClick={() => changer(passerPalier(prog, suite.palier, cat, Date.now()), 'Distances changées.')}>Passer</button>
        </div>
      )}
    </>
  )
}

/** Dans Progrès : le compte à rebours, comme un objectif. */
export function CompteARebours({ programme, jours }: { programme: Programme; jours: number }) {
  const h = programme.hyrox!, total = Math.max(1, joursAvant(h.date!, h.depuis))
  const part = Math.max(0, Math.min(1, 1 - jours / total))
  return <LigneCible vers={`programme/${programme.id}/course`} tete={<span className="dessin"><Icone n="coupe" /></span>} nom={`Hyrox, ${texteDateCourse(h.date!)}`} fait={String(jours)} but={`jour${jours > 1 ? 's' : ''}`} part={part} />
}
