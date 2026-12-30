import { useState, type ReactNode } from 'react'
import { AGE, ageActuel, DUREES, JOURS, LIEUX, MACHINES, MATERIEL, NIVEAUX, OBJECTIFS, PERSONNAGES, TAILLE, type Brouillon, type Profil } from '../donnees/profil'
import { POIDS } from '../donnees/objectifs'
import { texteNombre } from '../donnees/seance'
import { NOMBRE_QUESTIONS } from '../navigation'
import { Ecran, Feuille, Icone } from './Cadre'
import { Nombre } from './Nombre'

const cles = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]

function Choix({ actif, onClick, children, multiple }: { actif: boolean; onClick: () => void; children: ReactNode; multiple?: boolean }) {
  return <button type="button" role={multiple ? 'checkbox' : 'radio'} aria-checked={actif} className="choix" onClick={onClick}>{children}</button>
}

const TITRES = ['Ton but', 'Ton niveau', 'Ton lieu', 'Jours par semaine', 'Durée d’une séance', 'Ton personnage']

export const complete = (n: number, b: Brouillon): boolean =>
  [b.objectif, b.niveau, b.lieu, b.jours, b.duree, b.personnage][n - 1] !== undefined

/** Les réponses possibles à une question. choisir reçoit ce qui change. */
function Reponses({ n, b, choisir }: { n: number; b: Brouillon; choisir: (x: Brouillon) => void }) {
  const liste = <T extends Record<string, { nom: string; aide: string }>>(de: T, valeur: keyof T | undefined, poser: (x: keyof T) => void) =>
    cles(de).map((k) => <Choix key={String(k)} actif={valeur === k} onClick={() => poser(k)}><b>{de[k].nom}</b><span>{de[k].aide}</span></Choix>)
  const materiel = b.materiel ?? []
  const basculer = (m: Profil['materiel'][number]) => choisir({ materiel: materiel.includes(m) ? materiel.filter((x) => x !== m) : [...materiel, m] })
  const cases = (l: readonly Profil['materiel'][number][]) => <div className="cases">{l.map((m) => <Choix key={m} multiple actif={materiel.includes(m)} onClick={() => basculer(m)}>{MATERIEL[m]}</Choix>)}</div>
  return (
    <>
      <div role="radiogroup" aria-label={TITRES[n - 1]} className={n === 4 || n === 5 ? 'grille' : n === 6 ? 'personnages' : 'pile'}>
        {n === 1 && liste(OBJECTIFS, b.objectif, (objectif) => choisir({ objectif }))}
        {n === 2 && liste(NIVEAUX, b.niveau, (niveau) => choisir({ niveau }))}
        {n === 3 && liste(LIEUX, b.lieu, (lieu) => choisir({ lieu }))}
        {n === 4 && JOURS.map((j) => <Choix key={j} actif={b.jours === j} onClick={() => choisir({ jours: j })}><b>{j}</b></Choix>)}
        {n === 5 && DUREES.map((d) => <Choix key={d} actif={b.duree === d} onClick={() => choisir({ duree: d })}><b>{d}</b><span>min</span></Choix>)}
        {n === 6 && cles(PERSONNAGES).map((p) => (
          <Choix key={p} actif={b.personnage === p} onClick={() => choisir({ personnage: p })}>
            <img src={`${import.meta.env.BASE_URL}${p}.webp`} alt="" width="450" height="700" />
            <b>{PERSONNAGES[p]}</b>
          </Choix>
        ))}
      </div>
      {n === 3 && b.lieu === 'maison' && (
        <div className="materiel defile">
          <h3>Mes machines</h3>
          {cases(MACHINES)}
          <h3>Mon matériel</h3>
          {cases(cles(MATERIEL).filter((m) => !MACHINES.includes(m)))}
        </div>
      )}
    </>
  )
}

/** L'âge, la taille et le poids : facultatifs, sous le personnage. Le poids se change dans sa propre page une fois l'app commencée. */
function Mesures({ b, choisir, poids, genes }: { b: Brouillon; choisir: (x: Brouillon) => void; poids: ReactNode; genes?: ReactNode }) {
  return (
    <>
      <div className="groupe">
        <Nombre rang nom="Âge" unite="ans" valeur={ageActuel(b, Date.now())} pas={1} min={AGE.min} max={AGE.max} vide depart={30} changer={(n) => choisir({ age: n === null ? undefined : { ans: Math.round(n), le: Date.now() } })} />
        <Nombre rang nom="Taille" unite="cm" valeur={b.taille ?? null} pas={1} min={TAILLE.min} max={TAILLE.max} vide depart={170} changer={(n) => choisir({ taille: n === null ? undefined : Math.round(n) })} />
        {poids}
        {genes}
      </div>
      <p className="petit-texte">Facultatif. Sert à te proposer un premier poids et des séries adaptées.</p>
    </>
  )
}

/** Le parcours du début : une question par écran. */
export function Question({ n, depart, surSuite, surRetour }: { n: number; depart: Brouillon; surSuite: (b: Brouillon) => void; surRetour: () => void }) {
  const [b, setB] = useState<Brouillon>({ jours: 3, materiel: [], ...depart })
  return (
    <Ecran titre={TITRES[n - 1]} retour={surRetour} classe="question"
      entete={<div className="avance" role="img" aria-label={`Question ${n} sur ${NOMBRE_QUESTIONS}`}><i style={{ width: `${(n / NOMBRE_QUESTIONS) * 100}%` }} /></div>}
      pied={<button type="button" className="principal" disabled={!complete(n, b)} onClick={() => surSuite(b)}>{n === NOMBRE_QUESTIONS ? 'Terminer' : 'Continuer'}</button>}>
      <Reponses n={n} b={b} choisir={(x) => setB((a) => ({ ...a, ...x }))} />
      {n === 6 && (
        <details className="mesures-depart defile">
          <summary>Renseigner mes mesures</summary>
          <Mesures b={b} choisir={(x) => setB((a) => ({ ...a, ...x }))} poids={<Nombre rang nom="Poids" unite="kg" valeur={b.poids ?? null} pas={0.5} min={POIDS.min} max={POIDS.max} vide depart={70} changer={(x) => setB((a) => ({ ...a, poids: x ?? undefined }))} />} />
        </details>
      )}
    </Ecran>
  )
}

/** Une seule réponse à changer, depuis Moi. Chaque toucher est gardé. */
export function UneReponse({ n, profil, poids, genes, changer }: { n: number; profil: Profil; poids?: number; genes: number; changer: (p: Profil) => void }) {
  const choisir = (x: Brouillon) => changer({ ...profil, ...x })
  return (
    <Feuille titre={n === 6 ? 'Mon corps' : TITRES[n - 1]} fermer="moi/profil">
      {n !== 6 && <Reponses n={n} b={profil} choisir={choisir} />}
      {n === 6 && <Mesures b={profil} choisir={choisir} poids={<a className="ligne" href="#/moi/poids"><span className="nom-ligne">Poids</span><em>{poids ? `${texteNombre(poids)}\u00a0kg` : 'À noter'}</em><Icone n="droite" /></a>}
        genes={<a className="ligne" href="#/moi/genes"><span className="nom-ligne">Gênes et douleurs</span><em>{genes ? `${genes} zone${genes > 1 ? 's' : ''}` : 'Aucune'}</em><Icone n="droite" /></a>} />}
    </Feuille>
  )
}
