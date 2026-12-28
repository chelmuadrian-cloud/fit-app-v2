import { useState } from 'react'
import type { Catalogue } from '../donnees/exercices'
import type { Gene } from '../donnees/genes'
import { ATELIERS, changerCourse, creerHyrox, dateProposee, DIVISIONS, enDate, exerciceAtelier, joursAvant, lireDate, PALIERS, palierPropose, passerPalier, QUI, texteAvant, texteCharge, texteDateCourse, type Reponses } from '../donnees/hyrox'
import { JOURS, type Profil } from '../donnees/profil'
import type { Programme } from '../donnees/programme'
import { plusJours } from '../donnees/semaine'
import type { Donnees } from '../donnees/base'
import { Compteur, Ecran, Feuille, Icone, Segments } from './Cadre'
import { Dessin } from './Dessin'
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
      <Segments nom="Catégorie" valeur={r.qui} choix={choix(QUI)} choisir={(qui) => changer({ ...r, qui })} />
      <Segments nom="Division" valeur={r.division} choix={choix(DIVISIONS)} choisir={(division) => changer({ ...r, division })} />
    </>
  )
}

/** Les 8 ateliers officiels. À la maison, ce qui remplace chacun. */
function Etapes({ r, profil, cat }: { r: Reponses; profil: Profil; cat: Catalogue }) {
  const pris = new Set<string>()
  return (
    <>
      <h2>Le jour J : 1 km à pied avant chaque atelier</h2>
      <ol className="liste">
        {ATELIERS.map((a, i) => {
          const e = exerciceAtelier(a, profil, cat, pris)
          if (e) pris.add(e.id)
          return (
            <li key={a.id}>
              <span className="ligne">
                <Dessin id={a.id} />
                <span className="deux-lignes"><b>{i + 1}. {cat.get(a.id)!.nom}</b><small>{[texteTotal(a), texteCharge(a, r)].filter(Boolean).join(' à ')}</small>{e && e.id !== a.id && <small className="chez-toi">Chez toi : {e.nom}</small>}</span>
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}

/** Un nouveau programme Hyrox : quelques choix, et la semaine est prête. */
export function NouvelHyrox({ profil, cat, genes, nomVoulu, noms, ajouter }: { genes: Gene[]; profil: Profil; cat: Catalogue; nomVoulu: string; noms: string[]; ajouter: (p: Programme) => void }) {
  const [r, setR] = useState<Reponses>({ qui: profil.personnage === 'femme' ? 'femmes' : 'hommes', division: 'open', date: null })
  const [jours, setJours] = useState(profil.jours)
  const creer = () => {
    let nom = nomVoulu || 'Hyrox'
    for (let n = 2; !nomVoulu && noms.includes(nom); n++) nom = `Hyrox ${n}`
    ajouter(creerHyrox({ ...r, nom, jours }, profil, cat, Date.now(), genes))
  }
  return (
    <Ecran titre="Hyrox" retour="programme" pied={<button className="principal" onClick={creer}>Créer</button>}>
      <Course r={r} changer={setR} />
      <div className="groupe"><Compteur nom="Jours par semaine" texte={String(jours)} valeur={jours} min={JOURS[0]} max={JOURS[JOURS.length - 1]} pas={1} changer={(n) => setJours(n as Profil['jours'])} /></div>
      <Etapes r={r} profil={profil} cat={cat} />
    </Ecran>
  )
}

/** Le même réglage, plus tard. */
export function MaCourse({ prog, profil, cat, racine, changer }: Contexte) {
  const h = prog.hyrox!
  return (
    <Feuille titre="Mon objectif" fermer={racine}>
      <Course r={h} changer={({ qui, division, date }) => changer(changerCourse(prog, { qui, division, date }, Date.now()))} />
      <Etapes r={h} profil={profil} cat={cat} />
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
export function CompteARebours({ d, programme, jours }: { d: Donnees; programme: Programme; jours: number }) {
  const h = programme.hyrox!, total = Math.max(1, joursAvant(h.date!, h.depuis))
  const part = Math.max(0, Math.min(1, 1 - jours / total))
  const retour = d.programme?.id === programme.id ? '' : `${programme.nom} · `
  return (
    <article className="cible">
      <a href={`#/programme/${programme.id}/course`}>
        <b>Hyrox</b><Icone n="droite" />
        <span className="valeur">{jours}<small> jour{jours > 1 ? 's' : ''} · {retour}{texteDateCourse(h.date!)}</small></span>
        <span className="avance" role="progressbar" aria-label="Préparation" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}><i style={{ width: `${part * 100}%` }} /></span>
      </a>
    </article>
  )
}
