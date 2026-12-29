import { Fragment, useState } from 'react'
import { catalogue, depuisPerso, MUSCLES, nomMuscle, possible, PRECISIONS, precisionsDe, texteMaterielExercice, travaille, trouve, unOuDeux, type Exercice, type Muscle, type Cree, type Precision } from '../donnees/exercices'
import { geneDe, menager } from '../donnees/genes'
import { MATERIEL } from '../donnees/profil'
import { changerSeance, equivalents, LIMITES, nouvelId, nouvelleLigne, remplacerLigne, type Ligne, type Seance } from '../donnees/programme'
import { remplacerPar, retour } from '../navigation'
import { Apercu, aUnApercu, VoirDessin } from './Apercu'
import { Case, defile, Ecran, Feuille, Icone, Rond, Vide } from './Cadre'
import { Dessin } from './Dessin'
import { Marque } from './Genes'
import { ParMuscle } from './ParMuscle'
import { Nom, PoidsPrevu, type Contexte } from './Programme'

/** Le poids donné en créant un exercice, et s'il y en a un dans chaque main. */
type Charge = Pick<Ligne, 'poids' | 'deux'>
type Groupe = Muscle | 'cardio' | null
const detail = (e: Exercice) => [(e.muscles[0] && nomMuscle(e.muscles[0], e.precis)) || 'Cardio', texteMaterielExercice(e)].filter(Boolean).join(' · ')

/**
 * La bibliothèque d'exercices. Sans séance : on en crée une. Avec : on la complète. Avec une ligne : on la remplace.
 * On coche tout ce qu'on veut ; pour remplacer, un seul toucher suffit.
 */
export function Exercices(c: Contexte & { seance?: Seance; ligne?: Ligne; exo: boolean; apercu?: string; corps: boolean }) {
  const { racine, prog, cat, profil, seance: s, ligne, exo, apercu, corps, changer, d, changerPerso, changerPreferences } = c
  const propose = `Séance ${prog.seances.length + 1}`
  const [nom, setNom] = useState(propose)
  const [coches, setCoches] = useState<string[]>([])
  /** Les poids donnés en créant un exercice, jusqu'à ce qu'il entre dans la séance. */
  const [poids, setPoids] = useState<Record<string, Charge>>({})
  const [muscle, choisirMuscle] = useState<Groupe>(null)
  const [partie, setPartie] = useState<Precision | null>(null)
  const setMuscle = (m: Groupe) => { choisirMuscle(m); setPartie(null) }
  const [cherche, setCherche] = useState('')
  const [tout, setTout] = useState(false)
  const base = s ? `${racine}/seance/${s.id}` : 'programme'
  const page = `${racine}/${ligne ? `remplacer/${s!.id}/${ligne.id}` : s ? `ajouter/${s.id}` : 'creer'}`
  const ancien = ligne && cat.get(ligne.exercice)!

  const mots = cherche.trim()
  const proches = !!ancien && !muscle && !mots && !tout
  const deja = new Set(s?.exercices.map((l) => l.exercice))
  const reste = LIMITES.exercices - (s?.exercices.length ?? 0)
  const trouves = (l: Exercice[]) => (mots ? [2, 1].flatMap((r) => l.filter((e) => trouve(e, mots) === r)) : l)
  const tous = menager(trouves((proches ? equivalents(ancien, cat, profil) : [...cat.values()].filter((e) => tout || coches.includes(e.id) || possible(e, profil)))
    .filter((e) => !deja.has(e.id))), d.genes)
  // un muscle choisi : ceux qui le visent d'abord, puis ceux où il aide
  const groupes: [string, Exercice[]][] = !muscle ? [['', tous]]
    : muscle === 'cardio' ? [['', tous.filter((e) => e.role === 'cardio' || e.role === 'atelier')]]
      : ([['Vise ce muscle', 'vise'], ['L’aide', 'aide']] as const).map(([t, q]) => [t, tous.filter((e) => travaille(e, muscle, partie ?? undefined) === q)])
  const liste = groupes.flatMap(([, l]) => l)

  const prendre = (e: Exercice, p?: Charge) => {
    // même genre d'exercice : on garde les réglages choisis
    const garde = ancien!.unite === e.unite && ancien!.gros === e.gros && !ancien!.fixe && !e.fixe && ancien!.charge === e.charge
    changer(remplacerLigne(prog, s!.id, ligne!.id, { ...(garde ? { exercice: e.id, ...(ligne!.echauffement && { echauffement: ligne!.echauffement }) } : { ...nouvelleLigne(e, profil), id: ligne!.id }), ...p }), `${ancien!.nom} remplacé.`)
    retour(base)
  }
  const garder = () => {
    const lignes = coches.map((id): Ligne => ({ ...nouvelleLigne(cat.get(id)!, profil), ...poids[id] }))
    if (s) {
      changer(changerSeance(prog, s.id, (y) => ({ ...y, exercices: [...y.exercices, ...lignes] })))
      return retour(base)
    }
    const id = nouvelId()
    changer({ ...prog, seances: [...prog.seances, { id, nom: nom.trim().slice(0, 40) || propose, exercices: lignes }] })
    remplacerPar(`${racine}/seance/${id}`)
  }
  const ajoute = async (p: Cree, kg: Charge) => {
    await changerPerso([...d.perso, p])
    if (ligne) return prendre(catalogue([p]).get(p.id)!, kg)
    setCoches([...coches, p.id])
    setPoids({ ...poids, [p.id]: kg })
    setMuscle(null)
    setCherche('')
    retour(page)
  }
  const n = coches.length, vu = apercu && aUnApercu(apercu) ? cat.get(apercu) : undefined
  const cocher = (id: string) => setCoches(coches.includes(id) ? coches.filter((x) => x !== id) : [...coches, id])
  return (
    <>
      <Ecran fixe titre={ligne ? 'Remplacer' : s ? 'Ajouter' : 'Nouvelle séance'} retour={base} action={<Rond n="plus" nom="Créer un exercice" vers={`${page}/exo`} />}
        entete={
          <>
            {!s && <Nom valeur={nom} changer={setNom} />}
            <input type="search" placeholder="Chercher" aria-label="Chercher un exercice" value={cherche} enterKeyHint="search" onChange={(e) => setCherche(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            <div className="puces" role="group" aria-label="Filtrer">
              {profil.lieu === 'maison' && <button aria-pressed={!tout} onClick={() => setTout(!tout)}>Mon matériel</button>}
              <a className="puce" href={`#/${page}/muscle`}><Icone n="corps" />Par muscle</a>
              <button aria-pressed={muscle === 'cardio'} onClick={() => setMuscle(muscle === 'cardio' ? null : 'cardio')}>Cardio</button>
            </div>
            {muscle && muscle !== 'cardio' && (
              <div className="puces choix-muscle" role="group" aria-label="Muscle choisi">
                <button className="choisi" aria-label={`${MUSCLES[muscle]}, enlever ce choix`} onClick={() => setMuscle(null)}>{MUSCLES[muscle]}<Icone n="croix" /></button>
                {precisionsDe(muscle).map((p) => <button key={p} className="partie" aria-pressed={partie === p} onClick={() => setPartie(partie === p ? null : p)}>{PRECISIONS[p].nom}</button>)}
              </div>
            )}
          </>
        }
        pied={!ligne && <button className="principal" disabled={!n} onClick={garder}>{n === 0 ? 'Choisis des exercices' : `${s ? 'Ajouter' : 'Créer'} · ${n} exercice${n > 1 ? 's' : ''}`}</button>}>
        <ul className={`liste a-bouton ${defile(liste.length)}`}>
          {groupes.map(([titre, l]) => l.length > 0 && <Fragment key={titre}>{titre && <li className="titre-liste"><h2>{titre}</h2></li>}{l.map((e) => {
            const oui = coches.includes(e.id)
            const voir = aUnApercu(e.id)
            const texte = <>{!voir && <Dessin id={e.id} />}<span className="deux-lignes"><b>{e.nom}</b><small>{detail(e)}</small><Marque t={geneDe(e, d.genes)} /></span></>
            return (
              <li key={e.id}>
                {voir && <VoirDessin e={e} vers={`${page}/apercu/${e.id}`} />}
                {ligne ? <button className="ligne" onClick={() => prendre(e)}>{texte}</button>
                  : <button className="ligne" role="checkbox" aria-checked={oui} disabled={!oui && n >= reste} onClick={() => cocher(e.id)}>{texte}<Case oui={oui} /></button>}
              </li>
            )
          })}</Fragment>)}
        </ul>
        {liste.length === 0 && <Vide n="croix" action={<a className="secondaire" href={`#/${page}/exo`}><Icone n="plus" />Créer un exercice</a>}>Aucun exercice</Vide>}
        {proches && <button className="secondaire" onClick={() => setTout(true)}>Tous les exercices</button>}
      </Ecran>
      {vu && <Apercu key={vu.id} e={vu} d={d} fermer={page} changerPreferences={changerPreferences} renommer={c.renommer} pied={
        ligne ? <button className="principal" onClick={() => prendre(vu)}>Remplacer par celui-ci</button>
          : coches.includes(vu.id) ? <button className="secondaire" onClick={() => { cocher(vu.id); retour(page) }}>Ne plus le choisir</button>
            : <button className="principal" disabled={n >= reste} onClick={() => { cocher(vu.id); retour(page) }}>Choisir</button>} />}
      {corps && <ParMuscle personnage={profil.personnage} muscle={muscle === 'cardio' ? null : muscle} partie={partie} fermer={page} choisir={(m) => { setMuscle(m); retour(page) }} />}
      {exo && <Creer partie={partie ?? undefined} muscle={(muscle === 'cardio' ? null : muscle) ?? ancien?.muscles[0]} fermer={page} valider={ajoute} />}
    </>
  )
}

/** Le muscle, puis la partie si la famille en a : on peut rester sur la famille. */
export function ChoixPartie({ muscle, partie, changer }: { muscle: Muscle; partie?: Precision; changer: (x?: Precision) => void }) {
  const l = precisionsDe(muscle)
  return l.length ? <label className="ligne-choix"><span>Partie</span><select value={partie ?? ''} onChange={(e) => changer((e.target.value || undefined) as Precision | undefined)}><option value="">Sans préciser</option>{l.map((p) => <option key={p} value={p}>{PRECISIONS[p].nom}</option>)}</select></label> : null
}

function Creer({ muscle, partie, valider, fermer }: { muscle?: Muscle; partie?: Precision; valider: (p: Cree, kg: Charge) => Promise<void>; fermer: string }) {
  const [p, setP] = useState<Omit<Cree, 'id'>>({ nom: '', muscle: muscle ?? 'pectoraux', precis: partie, materiel: 'salle', unite: 'rep' })
  const [erreur, setErreur] = useState('')
  const [kg, setKg] = useState<Ligne['poids']>()
  const [deux, setDeux] = useState<true>()
  const e = depuisPerso({ ...p, id: '' })
  const garder = () => {
    if (!p.nom.trim()) return setErreur('Il manque le nom.')
    valider({ ...p, nom: p.nom.trim(), id: `perso-${nouvelId()}` }, { ...(e.charge && kg && { poids: kg }), ...(unOuDeux(e) && deux && { deux }) }).catch(() => setErreur('Pas enregistré. Réessaie.'))
  }
  const liste = (nom: string, valeur: string, choix: [string, string][], changer: (x: string) => void) => (
    <label className="ligne-choix"><span>{nom}</span><select value={valeur} onChange={(e) => changer(e.target.value)}>{choix.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
  )
  return (
    <Feuille titre="Créer un exercice" bouton="Annuler" fermer={fermer} pied={<button className="principal" onClick={garder}><Icone n="fait" />Créer</button>}>
      <input className="nom" placeholder="Nom" aria-label="Nom de l’exercice" value={p.nom} maxLength={40} autoComplete="off" enterKeyHint="done" aria-invalid={!!erreur} aria-describedby="err-nom" onChange={(e) => { setErreur(''); setP({ ...p, nom: e.target.value }) }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      <p id="err-nom" role="alert" className="erreur">{erreur}</p>
      <div className="groupe">
        {liste('Muscle', p.muscle, Object.entries(MUSCLES), (x) => setP({ ...p, muscle: x as Muscle, precis: undefined }))}
        <ChoixPartie muscle={p.muscle} partie={p.precis} changer={(precis) => setP({ ...p, precis })} />
        {liste('Matériel', p.materiel, [['salle', 'Machine de salle'], ['corps', 'Aucun'], ...Object.entries(MATERIEL)], (x) => setP({ ...p, materiel: x as Cree['materiel'] }))}
        {liste('On compte', p.unite, [['rep', 'Répétitions'], ['s', 'Secondes']], (x) => setP({ ...p, unite: x as Cree['unite'] }))}
        {e.charge && <PoidsPrevu e={e} valeur={kg?.kg ?? null} changer={setKg} deux={deux} changerDeux={unOuDeux(e) ? setDeux : undefined} />}
      </div>
    </Feuille>
  )
}
