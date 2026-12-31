import { Fragment, useState } from 'react'
import { catalogue, chercherExercices, MUSCLES, nomMuscle, possible, PRECISIONS, precisionsDe, technique, texteMaterielExercice, travaille, type PreferenceExercice, type Exercice, type Muscle, type Cree, type Precision } from '../donnees/exercices'
import { revenant } from '../donnees/coach'
import { geneDe, menager } from '../donnees/genes'
import { MATERIEL } from '../donnees/profil'
import { ajouterLignes, equivalents, joindre, LIMITES, nouvelId, nouvelleLigne, remplacerLigne, type Ligne, type Seance } from '../donnees/programme'
import { ouvrirDepuis, remplacerPar, retour } from '../navigation'
import { Apercu, VoirDessin } from './Apercu'
import { Nom, Case, defile, Ecran, Icone, Rond, Segments, Vide } from './Cadre'
import { Marque } from './Genes'
import { ParMuscle } from './ParMuscle'
import type { Contexte } from './Programme'

type Groupe = Muscle | 'cardio' | null
const detail = (e: Exercice) => [(e.muscles[0] && nomMuscle(e.muscles[0], e.precis)) || 'Cardio', texteMaterielExercice(e)].filter(Boolean).join(' · ')

/**
 * La bibliothèque d'exercices. Sans séance : on en crée une. Avec : on la complète, à la suite ou en superset. ligne : celle qu'on remplace. avec : celle qu'on enchaîne avec d'autres.
 * On coche tout ce qu'on veut ; pour remplacer, un seul toucher suffit. Un exercice peut revenir dans la même séance.
 */
export function Exercices(c: Contexte & { seance?: Seance; ligne?: Ligne; avec?: Ligne; exo: boolean; apercu?: string; corps: boolean }) {
  const { racine, prog, cat, profil, seance: s, ligne, avec, exo, apercu, corps, changer, d, changerPerso, changerPreferences } = c
  const propose = `Séance ${prog.seances.length + 1}`
  const [nom, setNom] = useState(propose)
  const [coches, setCoches] = useState<string[]>([])
  const [muscle, choisirMuscle] = useState<Groupe>(null)
  const [partie, setPartie] = useState<Precision | null>(null)
  const setMuscle = (m: Groupe) => { choisirMuscle(m); setPartie(null) }
  const [cherche, setCherche] = useState('')
  const [tout, setTout] = useState(false)
  const [filtre, filtrer] = useState<PreferenceExercice>()
  const ecartes = d.perso.filter((x) => x.preference === 'ecarte').length
  const favoris = d.perso.some((x) => x.preference === 'favori')
  const basculer = (choix: PreferenceExercice) => filtrer(filtre === choix ? undefined : choix)
  /** Deux ou trois exercices cochés : l'un après l'autre, ou enchaînés. */
  const [mode, setMode] = useState<'suite' | 'superset'>('suite')
  /** Un exercice déjà dans la séance, à enchaîner : on le prend là où il est, ou on en met un autre. */
  const [place, setPlace] = useState<'ici' | 'autre'>('ici')
  const base = avec ? `${racine}/ligne/${s!.id}/${avec.id}` : s ? `${racine}/seance/${s.id}` : 'programme'
  const page = `${racine}/${avec ? `superset/${s!.id}/${avec.id}` : ligne ? `remplacer/${s!.id}/${ligne.id}` : s ? `ajouter/${s.id}` : 'creer'}`
  const ancien = ligne && cat.get(ligne.exercice)!

  const mots = cherche.trim()
  const proches = !!ancien && !muscle && !mots && !tout && !filtre
  const groupe = !avec ? [] : avec.groupe ? s!.exercices.filter((l) => l.groupe === avec.groupe) : [avec]
  // les autres exercices de la séance : ils restent dans la liste, avec un mot pour le dire
  const ailleurs = (s?.exercices ?? []).filter((l) => l !== ligne && !groupe.includes(l)), fois = (id: string) => ailleurs.filter((l) => l.exercice === id).length
  const exclus = new Set([...groupe, ...(ligne ? [ligne] : [])].map((l) => l.exercice))
  const reste = avec ? LIMITES.superset - groupe.length : LIMITES.exercices - (s?.exercices.length ?? 0)
  const candidats = proches ? equivalents(ancien, cat, profil) : [...cat.values()].filter((e) =>
    filtre === 'ecarte' || tout || coches.includes(e.id) || possible(e, profil))
  const disponibles = candidats.filter((e) => !exclus.has(e.id))
  const tous = menager(proches ? disponibles : chercherExercices(disponibles, mots, profil, filtre), d.genes)
  // un muscle choisi : ceux qui le visent d'abord, puis ceux où il aide
  const groupes: [string, Exercice[]][] = !muscle ? (avec && !mots && ailleurs.length ? [['Dans ta séance', tous.filter((e) => fois(e.id))], ['Les autres', tous.filter((e) => !fois(e.id))]] : [['', tous]])
    : muscle === 'cardio' ? [['', tous.filter((e) => e.role === 'cardio' || e.role === 'atelier')]]
      : ([['Vise ce muscle', 'vise'], ['L’aide', 'aide']] as const).map(([t, q]) => [t, tous.filter((e) => travaille(e, muscle, partie ?? undefined) === q)])
  const liste = groupes.flatMap(([, l]) => l)

  const neuve = (e: Exercice): Ligne => ({ ...nouvelleLigne(e, profil), ...revenant(e, s?.exercices.filter((l) => l !== ligne) ?? [], d, Date.now(), cat) })
  const prendre = (e: Exercice) => {
    // même genre d'exercice : on garde les réglages choisis
    const garde = ancien!.unite === e.unite && ancien!.gros === e.gros && !ancien!.fixe && !e.fixe && ancien!.charge === e.charge
    changer(remplacerLigne(prog, s!.id, ligne!.id, { ...(garde ? { exercice: e.id, ...(ligne!.echauffement && { echauffement: ligne!.echauffement }), ...revenant(e, ailleurs, d, Date.now(), cat) } : { ...neuve(e), id: ligne!.id }) }), `${ancien!.nom} remplacé.`)
    retour(base)
  }
  const garder = () => {
    if (avec) {
      const venus = coches.map((id) => (place === 'ici' && ailleurs.find((l) => l.exercice === id)) || neuve(cat.get(id)!))
      changer(joindre(prog, s!.id, avec.id, venus.map((l) => (ailleurs.includes(l) ? l.id : l))))
      return ouvrirDepuis(`${racine}/seance/${s!.id}`, `${racine}/ligne/${s!.id}/${venus[0].id}`)
    }
    const lignes = coches.map((id) => neuve(cat.get(id)!)), ensemble = enchainable && mode === 'superset'
    if (s) {
      changer(ajouterLignes(prog, s.id, lignes, ensemble))
      // un seul exercice, ou un superset : on le règle tout de suite
      return lignes.length === 1 || ensemble ? remplacerPar(`${racine}/ligne/${s.id}/${lignes[0].id}`) : retour(base)
    }
    const id = nouvelId()
    changer(ajouterLignes({ ...prog, seances: [...prog.seances, { id, nom: nom.trim().slice(0, 40) || propose, exercices: [] }] }, id, lignes, ensemble))
    remplacerPar(`${racine}/seance/${id}`)
  }
  const direct = !!s && !ligne && !avec && coches.length === 0
  const ajoute = async (p: Cree) => {
    await changerPerso([...d.perso, p])
    const e = catalogue([p]).get(p.id)!
    if (ligne) return prendre(e)
    if (direct && s) {
      const l = neuve(e)
      changer(ajouterLignes(prog, s.id, [l], false))
      return ouvrirDepuis(base, `${racine}/ligne/${s.id}/${l.id}`)
    }
    setCoches([...coches, p.id])
    setMuscle(null)
    setCherche('')
    filtrer(undefined)
    retour(page)
  }
  const n = coches.length, enchainable = !ligne && !avec && n > 1 && n <= LIMITES.superset, deplacables = avec ? coches.filter(fois) : [], vu = apercu && !exclus.has(apercu) ? cat.get(apercu) : undefined
  if (exo) return <Creer direct={direct} partie={partie ?? undefined} muscle={(muscle === 'cardio' ? null : muscle) ?? ancien?.muscles[0]} fermer={page} valider={ajoute} />
  const cocher = (id: string) => setCoches(coches.includes(id) ? coches.filter((x) => x !== id) : [...coches, id])
  return (
    <>
      <Ecran fixe classe="choix-exercices" titre={avec ? 'Superset avec…' : ligne ? 'Remplacer' : s ? 'Ajouter' : 'Nouvelle séance'} retour={ligne ? `${racine}/ligne/${s!.id}/${ligne.id}` : base} action={(ligne || n < reste) && <Rond n="plus" nom="Créer un exercice" vers={`${page}/exo`} />}
        entete={
          <>
            {!s && <Nom valeur={nom} changer={setNom} />}
            <input type="search" placeholder="Nom, muscle ou matériel" aria-label="Chercher un exercice" value={cherche} enterKeyHint="search" onChange={(e) => setCherche(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            <div className="puces" role="group" aria-label="Filtrer">
              <button className="filtre-favoris" aria-pressed={filtre === 'favori'} onClick={() => basculer('favori')}><Icone n="merci" />Favoris</button>
              {ecartes > 0 && <button aria-pressed={filtre === 'ecarte'} onClick={() => basculer('ecarte')}>Écartés ({ecartes})</button>}
              {profil.lieu === 'maison' && filtre !== 'ecarte' && <button aria-pressed={!tout} onClick={() => setTout(!tout)}>Mon matériel</button>}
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
        pied={!ligne && (
          <div className="pied-choix">
            {enchainable && <Segments nom="Comment les ajouter" valeur={mode} choix={[['suite', 'À la suite'], ['superset', 'En superset']]} choisir={setMode} />}
            {deplacables.length > 0 && <><p>{deplacables.length > 1 ? 'Ils sont déjà dans ta séance.' : `${cat.get(deplacables[0])!.nom} est déjà dans ta séance.`}</p><Segments nom="Déjà dans la séance" valeur={place} choix={[['ici', deplacables.length > 1 ? 'Les déplacer ici' : 'Le déplacer ici'], ['autre', deplacables.length > 1 ? 'En mettre d’autres' : 'En mettre un autre']]} choisir={setPlace} /></>}
            <button className="principal" disabled={!n} onClick={garder}>{n === 0 ? (avec ? 'Choisis un exercice' : 'Choisis des exercices') : avec ? 'Enchaîner' : enchainable && mode === 'superset' ? `${s ? 'Ajouter' : 'Créer'} ce superset` : `${s ? 'Ajouter' : 'Créer'} · ${n} exercice${n > 1 ? 's' : ''}`}</button>
          </div>
        )}>
        {liste.length > 0 && <ul className={`liste a-bouton ${defile(liste.length)}`}>
          {groupes.map(([titre, l]) => l.length > 0 && <Fragment key={titre}>{titre && <li className="titre-liste"><h2>{titre}</h2></li>}{l.map((e) => {
            const oui = coches.includes(e.id)
            const texte = <span className="deux-lignes">
              <b>{e.preference === 'favori' && <span className="repere-favori" role="img" aria-label="Favori"><Icone n="merci" /></span>}{e.nom}</b>
              <small>{technique(e, profil) && 'Technique · '}{!fois(e.id) ? detail(e) : `Déjà dans ta séance${fois(e.id) > 1 ? `, ${fois(e.id)} fois` : ''}`}</small>
              <Marque t={geneDe(e, d.genes)} />
            </span>
            const vers = `${page}/apercu/${e.id}`
            return (
              <li key={e.id}>
                <VoirDessin e={e} vers={vers} />
                {e.preference === 'ecarte' ? <a className="ligne" href={`#/${vers}`}>{texte}<Icone n="droite" /></a>
                  : ligne ? <button className="ligne" onClick={() => prendre(e)}>{texte}</button>
                  : <button className="ligne" role="checkbox" aria-checked={oui} disabled={!oui && n >= reste} onClick={() => cocher(e.id)}>{texte}<Case oui={oui} /></button>}
              </li>
            )
          })}</Fragment>)}
        </ul>}
        {!liste.length && (filtre === 'favori' && !favoris
          ? <Vide n="merci" action={<button className="secondaire" onClick={() => filtrer(undefined)}>Voir les exercices</button>}>Touche l’image d’un exercice, puis « Favori ».</Vide>
          : <Vide n="loupe" action={<button className="secondaire" onClick={() => { setMuscle(null); filtrer(undefined); setCherche(''); setTout(false) }}>Effacer les filtres</button>}>Aucun résultat</Vide>)}
        {proches && <button className="secondaire" onClick={() => setTout(true)}>Tous les exercices</button>}
      </Ecran>
      {vu && <Apercu key={vu.id} e={vu} d={d} fermer={page} changerPerso={changerPerso}
        exclusion={(ecarte) => {
          if (ecarte) setCoches((l) => l.filter((id) => id !== vu.id))
          else if (filtre === 'ecarte' && ecartes === 1) filtrer(undefined)
        }} changerPreferences={changerPreferences} renommer={c.renommer} pied={
        ligne ? <button className="principal" onClick={() => prendre(vu)}>Remplacer par celui-ci</button>
          : coches.includes(vu.id) ? <button className="secondaire" onClick={() => { cocher(vu.id); retour(page) }}>Ne plus le choisir</button>
            : <button className="principal" disabled={n >= reste} onClick={() => { cocher(vu.id); retour(page) }}>Choisir</button>} />}
      {corps && <ParMuscle personnage={profil.personnage} muscle={muscle === 'cardio' ? null : muscle} partie={partie} fermer={page} choisir={(m) => { setMuscle(m); retour(page) }} />}
    </>
  )
}

/** Le muscle, puis la partie si la famille en a : on peut rester sur la famille. */
export function ChoixPartie({ muscle, partie, changer }: { muscle: Muscle; partie?: Precision; changer: (x?: Precision) => void }) {
  const l = precisionsDe(muscle)
  return l.length ? <label className="ligne-choix"><span>Partie</span><select value={partie ?? ''} onChange={(e) => changer((e.target.value || undefined) as Precision | undefined)}><option value="">Sans préciser</option>{l.map((p) => <option key={p} value={p}>{PRECISIONS[p].nom}</option>)}</select></label> : null
}

function Creer({ direct, muscle, partie, valider, fermer }: { direct: boolean; muscle?: Muscle; partie?: Precision; valider: (p: Cree) => Promise<void>; fermer: string }) {
  const [p, setP] = useState<Omit<Cree, 'id'>>({ nom: '', muscle: muscle ?? 'pectoraux', precis: partie, materiel: 'salle', unite: 'rep' })
  const [erreur, setErreur] = useState('')
  const [occupe, patienter] = useState(false)
  const garder = () => {
    if (!p.nom.trim()) return setErreur('Il manque le nom.')
    if (occupe) return
    patienter(true)
    valider({ ...p, nom: p.nom.trim(), id: `perso-${nouvelId()}` }).catch(() => { patienter(false); setErreur('Pas enregistré. Réessaie.') })
  }
  const liste = (nom: string, valeur: string, choix: [string, string][], changer: (x: string) => void) => (
    <label className="ligne-choix"><span>{nom}</span><select value={valeur} onChange={(e) => changer(e.target.value)}>{choix.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
  )
  return (
    <Ecran fixe classe="un-exercice creation-exo" titre="Créer un exercice" retour={fermer} pied={<button className="principal" disabled={occupe} onClick={garder}>{direct ? 'Créer et régler' : 'Créer'}<Icone n="droite" /></button>}>
      <label className="petit-texte" htmlFor="nom-exercice">Nom du mouvement</label>
      <input id="nom-exercice" className="nom" placeholder="Nom" aria-label="Nom de l’exercice" value={p.nom} maxLength={40} autoComplete="off" enterKeyHint="done" aria-invalid={!!erreur} aria-describedby="err-nom" onChange={(e) => { setErreur(''); setP({ ...p, nom: e.target.value }) }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      <p id="err-nom" role="alert" className="erreur">{erreur}</p>
      <div className="groupe defile">
        {liste('Muscle', p.muscle, Object.entries(MUSCLES), (x) => setP({ ...p, muscle: x as Muscle, precis: undefined }))}
        <ChoixPartie muscle={p.muscle} partie={p.precis} changer={(precis) => setP({ ...p, precis })} />
        {liste('Matériel', p.materiel, [['salle', 'Machine de salle'], ['corps', 'Aucun'], ...Object.entries(MATERIEL)], (x) => setP({ ...p, materiel: x as Cree['materiel'] }))}
      </div>
      <h2>Comment le compter ?</h2>
      <Segments nom="On compte" valeur={p.unite} choix={[['rep', 'Répétitions'], ['s', 'Secondes']]} choisir={(unite) => setP({ ...p, unite })} />
      <p className="precision-exo">{direct ? 'Tu régleras les séries et le repos sur la fiche suivante.' : 'Les réglages se font sur la fiche de l’exercice dans la séance.'}</p>
    </Ecran>
  )
}
