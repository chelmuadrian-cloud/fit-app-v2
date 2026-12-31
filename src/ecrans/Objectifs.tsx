import { useState } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { prochaineCourse } from '../donnees/hyrox'
import { actuel, avisCible, noterPesee, POIDS, refusCible, resteAViser, suiviCible } from '../donnees/objectifs'
import { BUTS, type But, type Cible } from '../donnees/profil'
import { exerciceDuBut } from '../donnees/progres'
import { texteNombre } from '../donnees/seance'
import { ESSAI } from '../identite'
import { provenance, remplacerPar, retour } from '../navigation'
import { defile, Feuille, Icone, LigneCible, Segments, Vide } from './Cadre'
import { CompteARebours } from './Hyrox'
import { Dessin } from './Dessin'
import { Nombre } from './Nombre'

export const ONGLET_OBJECTIFS = ESSAI ? 'progres/objectifs' : 'progres'
const unite = (q: But['quoi']) => BUTS[q].unite.replace('répétitions', 'rép.').replace('secondes', 's').replace('minutes', 'min')
const avec = (n: number, q: But['quoi']) => `${texteNombre(n)}\u00a0${unite(q)}`

/** Une ligne par objectif : tout se voit d'un coup, même avec huit objectifs. Le reste est dans le panneau. */
export function MesObjectifs({ d }: { d: Donnees }) {
  const l = d.profil!.cibles
  const course = prochaineCourse([...(d.programme ? [d.programme] : []), ...d.autres], Date.now())
  const ajouter = ESSAI && resteAViser(l) && <a className="principal" href="#/progres/objectif"><Icone n="plus" />Ajouter un objectif</a>
  if (!l.length && !course) {
    if (!ESSAI) return <Vide n="cible" action={<a className="principal" href="#/progres/objectif">Choisir un objectif</a>}>Vise un poids, une durée ou un nombre.</Vide>
    return <div className="vide premier-objectif">
      <Icone n="cible" />
      <h2>Quel objectif veux-tu atteindre ?</h2>
      <p>Par exemple, faire 15 pompes ou tenir 1 minute en gainage.</p>
      {ajouter}
    </div>
  }
  return <>
    {ESSAI && <h2>Mes objectifs</h2>}
    <ul className={`liste ${defile(l.length + (course ? 1 : 0))}`}>
      {course && <CompteARebours {...course} />}
      {l.map((c, i) => {
        const s = suiviCible(c, d.historique, d.pesees), id = exerciceDuBut(c.quoi)
        // le poids du corps ouvre sa courbe : on s'y pèse, et son objectif se change de là
        return <LigneCible key={c.quoi} vers={c.quoi === 'poids' ? 'progres/poids' : `progres/objectif/${i}`} tete={id ? <Dessin id={id} /> : <span className="dessin"><Icone n="balance" /></span>} nom={BUTS[c.quoi].nom} fait={texteNombre(s.actuel)} but={`/ ${avec(c.valeur, c.quoi)}`} part={s.part} atteint={s.atteint} />
      })}
    </ul>
    {ajouter}
  </>
}

export function Peser({ d, fermer, valider = fermer, courbe, ecrire }: { d: Donnees; fermer: string; valider?: string; courbe?: string; ecrire: (x: Ecriture) => void }) {
  const [kg, setKg] = useState(d.pesees.at(-1)?.kg ?? 70)
  return (
    <Feuille titre="Mon poids" bouton="Annuler" fermer={fermer} pied={<button className="principal" onClick={() => { ecrire({ pesees: noterPesee(d.pesees, kg, Date.now()) }); retour(valider) }}>Noter</button>}>
      <Nombre nom="Mon poids" unite="kg" valeur={kg} pas={0.5} min={POIDS.min} max={POIDS.max} changer={(n) => n !== null && setKg(n)} />
      {courbe && d.pesees.length > 0 && <button className="texte-lien" onClick={() => remplacerPar(courbe)}>Voir mes pesées</button>}
    </Feuille>
  )
}

const GENRES = { force: 'Force', corps: 'Sans poids', cardio: 'Cardio', poids: 'Poids' } as const
type Genre = keyof typeof GENRES
const genre = (q: But['quoi']): Genre => (q === 'poids' ? 'poids' : /-(min|km)$/.test(q) ? 'cardio' : BUTS[q].unite === 'kg' ? 'force' : 'corps')
const ORDRE: But['quoi'][] = ['developpe', 'squat', 'souleve', 'halteres']
const CLES = Object.keys(BUTS) as But['quoi'][]
/** Une première cible raisonnable, à changer d'un toucher. */
const proposer = (q: But['quoi'], a: number): number =>
  q === 'poids' ? a : a > 0 ? (BUTS[q].unite === 'kg' ? Math.max(a + 2.5, Math.round((a * 1.1) / 2.5) * 2.5) : Math.ceil(a * 1.2)) : ({ kg: q === 'halteres' ? 20 : 60, répétitions: 10, secondes: 60, minutes: 30, km: 5 } as const)[BUTS[q].unite]

/** Choisir ou changer un objectif. n : sa place, absente pour un nouveau. */
export function UnObjectif({ d, n, enregistrer }: { d: Donnees; n?: number; enregistrer: (x: Ecriture) => Promise<void> }) {
  const origine = provenance()
  const fermer = ESSAI && (origine === 'moi/poids' || origine === 'progres/poids') ? origine : ONGLET_OBJECTIFS
  const profil = d.profil!, avant: Cible | undefined = n === undefined ? undefined : profil.cibles[n]
  const pris = new Set(profil.cibles.filter((c) => c !== avant).map((c) => c.quoi))
  const libres = (g: Genre) => (g === 'force' ? ORDRE : CLES.filter((q) => genre(q) === g)).filter((q) => !pris.has(q))
  const depart = (q: But['quoi']) => actuel(q, d.historique, d.pesees)
  const premier = avant?.quoi ?? (['force', 'corps', 'cardio', 'poids'] as const).flatMap(libres)[0]
  const [quoi, setQuoi] = useState<But['quoi']>(premier)
  const [poids, setPoids] = useState<number>(d.pesees.at(-1)?.kg ?? 70)
  const [valeur, setValeur] = useState(avant?.valeur ?? proposer(premier, depart(premier)))
  const [erreur, setErreur] = useState('')
  const g = genre(quoi)
  const a = quoi === 'poids' ? poids : depart(quoi)
  const choisir = (q: But['quoi']) => { setQuoi(q); setErreur(''); setValeur(proposer(q, q === 'poids' ? poids : depart(q))) }
  const poser = (cibles: Cible[], x: Ecriture = {}) => { enregistrer({ profil: { ...profil, cibles }, ...x }).then(() => retour(fermer), () => {}) }
  const valider = () => {
    const non = refusCible(quoi, valeur, a, profil)
    if (non) return setErreur(non)
    // le départ ne bouge pas quand on change seulement la valeur visée
    const c: Cible = { quoi, valeur, depart: avant?.quoi === quoi && avant.depart > 0 ? avant.depart : a }
    const pesees = quoi === 'poids' && poids !== d.pesees.at(-1)?.kg ? { pesees: noterPesee(d.pesees, poids, Date.now()) } : {}
    poser(avant ? profil.cibles.map((x) => (x === avant ? c : x)) : [...profil.cibles, c], pesees)
  }
  const avis = quoi === 'poids' ? undefined : avisCible({ quoi, valeur }, a, d.programme)[0]
  const genres = (Object.keys(GENRES) as Genre[]).filter((x) => libres(x).length)
  return (
    <Feuille titre="Objectif" bouton="Annuler" fermer={fermer} pied={<button className="principal" onClick={valider}>Valider</button>}>
      <Segments nom="Genre" valeur={g} choix={genres.map((x) => [x, GENRES[x]] as const)} choisir={(x) => choisir(libres(x)[0])} />
      {g !== 'poids' && (
        <div className="groupe">
          <label className="ligne-choix"><span>{g === 'cardio' ? 'Machine' : 'Exercice'}</span>
            <select value={quoi} onChange={(e) => choisir(e.target.value as But['quoi'])}>
              {libres(g).map((q) => <option key={q} value={q}>{BUTS[q].nom}{g === 'cardio' ? ` (${unite(q)})` : ''}</option>)}
            </select>
          </label>
        </div>
      )}
      {quoi === 'poids' && <><h3>Aujourd’hui</h3><Nombre nom="Mon poids aujourd’hui" unite="kg" valeur={poids} pas={0.5} max={POIDS.max} changer={(x) => { setPoids(Math.max(POIDS.min, x ?? POIDS.min)); setErreur('') }} /><h3>Objectif</h3></>}
      <Nombre key={quoi} nom="Objectif" unite={BUTS[quoi].unite + (quoi === 'halteres' ? ' par haltère' : '')} valeur={valeur} pas={quoi === 'poids' ? 0.5 : BUTS[quoi].unite === 'secondes' ? 5 : 1} max={BUTS[quoi].max} changer={(x) => { setValeur(x ?? 1); setErreur('') }} />
      {quoi !== 'poids' && a > 0 && <p className="petit-texte">Ton meilleur : {avec(a, quoi)}</p>}
      {avis && !erreur && <p className="petit-texte">{avis}</p>}
      <p role="alert" className="erreur">{erreur}</p>
      {avant && <button className="secondaire danger" onClick={() => poser(profil.cibles.filter((x) => x !== avant))}><Icone n="poubelle" />Enlever</button>}
    </Feuille>
  )
}
