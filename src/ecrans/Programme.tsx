import { useEffect, useRef, useState } from 'react'
import { tousLesProgrammes, type Donnees } from '../donnees/base'
import { proposer, repereDebutant } from '../donnees/coach'
import { catalogue, MUSCLES, possible, type Catalogue, type Muscle, type Perso } from '../donnees/exercices'
import { LIEUX, type Profil } from '../donnees/profil'
import { bouger, changerSeance, creerProgramme, enchaine, enleverLigne, enleverSeance, lieuDe, LIMITES, minutes, musclesOublies, NOM_PROGRAMME, programmeVide, REGLAGES, texteLigne, texteRepos, toutRegler, type Reglage, type Programme as Prog, type Seance } from '../donnees/programme'
import { comparables, meilleure, texteTemps, totalDe } from '../donnees/course'
import { aRedemander, cleGene, geneDe, nomGene } from '../donnees/genes'
import { aAdapter, versionMaison, type Hyrox } from '../donnees/hyrox'
import { TEMPO, texteNombre, type Preferences } from '../donnees/seance'
import { CARDIO_MINUTES, cardiosDe, court, datesAVenir, enleverCardio, joursDe, nomCardio, nomCase, poserSeance, proposerJours, recuperation, sansJour, seanceCardio, seancePrete, texteJourCourt, texteQuand, type Quoi } from '../donnees/semaine'
import { remplacerPar, retour } from '../navigation'
import { differe } from './Differe'
import { Nom, Compteur, Ecran, Feuille, Icone, Ligne, Segments, Vide } from './Cadre'
import { Apercu } from './Apercu'
import { LancerCourse } from './CourseHyrox'
import { Dessin } from './Dessin'
import { Enlever, LigneEnlevable, lireEnlever, type AEnlever } from './Enlever'
import { Exercices } from './Exercices'
import { Marque } from './Genes'
import { EtatCourse, MaCourse, NouvelHyrox } from './Hyrox'
import { ChaqueSemaine, ChoisirCardio, DepartSeance, majuscule, UnCardio } from './Semaine'
import { UnExercice } from './UnExercice'

export type Props = {
  d: Donnees
  page: string[]
  /** annulable : le message affiché avec le bouton « Annuler ». */
  changer: (p: Prog, annulable?: string) => void
  ajouter: (p: Prog) => void
  importerIA: (p: Prog) => Promise<void>
  validerProfilIA: (profil: Profil) => Promise<void>
  utiliser: (id: string) => void
  dupliquer: (p: Prog) => void
  supprimer: (p: Prog) => void
  changerPerso: (l: Perso[]) => Promise<void>
  renommer: (exercice: string, nom: string) => void
  changerPreferences: (p: Preferences) => void
  demarrer: (s: Seance) => void
  lancerCourse: (h: Hyrox) => void
}
/** racine : l'adresse du programme ouvert. */
export type Contexte = Props & { profil: Profil; prog: Prog; cat: Catalogue; racine: string }

const CreationIA = differe(() => import('./CreationIA').then((m) => m.CreationIA))

/** L'écran du programme en cours. Un seul programme se montre à la fois : celui qu'on fait. Les autres sont dans la liste déroulante. */
export function Programme(props: Props) {
  const { d } = props
  // Le nom choisi reste local pendant la préparation du programme.
  const [nomVoulu, setNomVoulu] = useState('')
  if (!d.profil) return <Ecran titre="Programme"><Vide n="calendrier" action={<a className="principal" href="#/questions/1">Commencer</a>}>Quelques questions, et ton programme est prêt.</Vide></Ecran>
  const cat = catalogue(d.perso), profil = d.profil, tous = tousLesProgrammes(d), prog = d.programme
  const neuf = { ...props, profil, cat, choisirNom: setNomVoulu }, [ou, ...suite] = props.page
  if (ou === 'nouveau' && suite[0] === 'ia') return <CreationIA d={d} profil={profil} cat={cat} nomVoulu={nomVoulu} etape={suite[1]} enregistrerProfil={props.validerProfilIA} importer={props.importerIA} />
  if (ou === 'nouveau' && suite[0] === 'hyrox' && tous.length < LIMITES.programmes) return <NouvelHyrox profil={profil} cat={cat} genes={d.genes} nomVoulu={nomVoulu} noms={tous.map((p) => p.nom)} ajouter={props.ajouter} ateliers={suite[1] === 'ateliers'} />
  if (!tous.length) return <Ecran titre="Programme"><div className="milieu-page"><Nouveau {...neuf} /></div></Ecran>
  const dessus = (
    <>
      {ou === 'choisir' && <Liste {...neuf} ouvert={lireEnlever(suite)} />}
      {ou === 'nouveau' && tous.length < LIMITES.programmes && <Feuille titre="Créer un programme" bouton="Annuler" fermer="programme"><Nouveau {...neuf} /></Feuille>}
    </>
  )
  if (!prog) return <><Ecran titre="Programme" classe="compact" action={<Creation nombre={tous.length} />}><MesProgrammes nombre={tous.length} /><Vide n="calendrier">Choisis le programme que tu veux suivre.</Vide></Ecran>{dessus}</>
  const c: Contexte = { ...props, profil, prog, cat, racine: `programme/${prog.id}` }
  // l'adresse d'un autre programme, gardée d'avant : on montre celui qui est en cours
  const [nom, a, b] = ou === prog.id ? suite : []
  const seance = prog.seances.find((s) => s.id === a)
  const ligne = seance?.exercices.find((l) => l.id === b)
  const exo = props.page.at(-1) === 'exo', corps = props.page.at(-1) === 'muscle', apercu = props.page.at(-2) === 'apercu' ? props.page.at(-1) : undefined

  // des écrans entiers
  if (nom === 'creer' && prog.seances.length < LIMITES.seances) return <Exercices {...c} exo={exo} corps={corps} apercu={apercu} />
  if (nom === 'ajouter' && seance) return <Exercices {...c} seance={seance} exo={exo} corps={corps} apercu={apercu} />
  if (nom === 'remplacer' && seance && ligne) return <Exercices {...c} seance={seance} ligne={ligne} exo={exo} corps={corps} apercu={apercu} />
  if (nom === 'superset' && seance && ligne) return <Exercices {...c} seance={seance} avec={ligne} exo={exo} corps={corps} apercu={apercu} />
  // un exercice, avec tous ses réglages ; d'un exercice à l'autre d'un superset, c'est la même page
  if (nom === 'ligne' && seance && ligne) {
    return (
      <>
        <UnExercice key={ligne.groupe ?? ligne.id} {...c} seance={seance} ligne={ligne} />
        {props.page[4] === 'apercu' && <Apercu e={cat.get(ligne.exercice)!} d={d} fermer={`${c.racine}/ligne/${seance.id}/${ligne.id}`} changerPreferences={props.changerPreferences} changerPerso={props.changerPerso} renommer={props.renommer} />}
      </>
    )
  }
  if (nom === 'reglages') return <ToutRegler {...c} />
  // une séance, et ses panneaux par-dessus
  if (nom === 'seance' && seance) {
    const base = `${c.racine}/seance/${seance.id}`
    return (
      <>
        <UneSeance key={seance.id} {...c} seance={seance} ordre={b === 'ordre'} ouvert={lireEnlever(props.page.slice(3))} />
        {b === 'lancer' && !d.encours && seancePrete(seance) && <Lancer {...c} seance={seance} fermer={base} />}
      </>
    )
  }
  // le programme en cours, et ses panneaux
  return (
    <>
      <UnProgramme key={prog.id} {...c} nombre={tous.length} ouvert={nom === 'enlever' ? lireEnlever(suite) : null} />
      {dessus}
      {nom === 'cardio' && a && cat.get(a)?.cardio && <UnCardio key={a} {...c} exercice={a} />}
      {nom === 'ajout' && <ChoisirCardio {...c} fermer="programme" choisir={(x) => remplacerPar(`${c.racine}/cardio/${x}`)} />}
      {nom === 'plus' && <Plus {...c} />}
      {nom === 'course' && prog.hyrox && <MaCourse {...c} />}
      {nom === 'complete' && prog.hyrox && <LancerCourse {...c} />}
    </>
  )
}

function Creation({ nombre }: { nombre: number }) {
  if (nombre >= LIMITES.programmes) return <small>{LIMITES.programmes} programmes sur {LIMITES.programmes}</small>
  return <a className="secondaire creer-prog" aria-label="Créer un programme" href="#/programme/nouveau"><Icone n="plus" />Créer</a>
}

/** Le choix et les options sont deux cibles distinctes, dans la même carte. */
function MesProgrammes({ prog, nombre }: { prog?: Prog; nombre: number }) {
  return (
    <div className="choix-programme">
      <a className="en-cours-prog" href="#/programme/choisir" aria-haspopup="dialog">
        <span><small>Mes programmes ({nombre})</small><b>{prog?.nom ?? 'Choisis un programme'}</b></span>
        <Icone n="bas" />
      </a>
      {prog && <a className="options-prog" href={`#/programme/${prog.id}/plus`} aria-label={`Options de ${prog.nom}`}><Icone n="reglage" />Options</a>}
    </div>
  )
}

/** La liste déroulante. Toucher un programme le choisit : ses séances s'affichent, et le calendrier de « Ma salle » suit. Une touche longue pour l'enlever. */
function Liste({ d, utiliser, supprimer, ouvert }: Props & { ouvert: AEnlever }) {
  const f = useRef<HTMLDialogElement>(null), l = tousLesProgrammes(d), actuel = d.programme, vise = ouvert && l.find((p) => p.id === ouvert.id)
  const fermer = () => retour('programme')
  useEffect(() => {
    // elle se déroule de l'endroit même où l'on a touché
    const x = f.current!, champ = document.querySelector('.ecran .choix-programme')?.getBoundingClientRect()
    if (champ) { x.style.top = `${champ.top}px`; x.style.left = `${champ.left}px`; x.style.width = `${champ.width}px`; x.style.maxHeight = `calc(100dvh - ${champ.top + 16}px)` }
    if (!x.open) x.showModal()
    x.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
    return () => x.close()
  }, [])
  return (
    <>
      <dialog ref={f} className="deroule" aria-label="Changer de programme" onCancel={(e) => { e.preventDefault(); fermer() }} onClick={(e) => { if (e.target === f.current) fermer() }}>
        <button type="button" className="en-cours-prog" aria-expanded onClick={fermer}><span><b>Mes programmes ({l.length})</b></span><Icone n="haut" /></button>
        <ul role="listbox" aria-label="Mes programmes">
          {l.map((p) => {
            const oui = p === actuel, lieu = lieuDe(p), n = p.seances.length
            return (
              <LigneEnlevable key={p.id} id={p.id} nom={p.nom} base="programme/choisir" ouvert={ouvert} classe={oui ? 'oui' : ''}>
                <button type="button" className="ligne" role="option" aria-selected={oui} onClick={() => { if (!oui) utiliser(p.id); fermer() }}>
                  {lieu ? <i className="lieu" role="img" aria-label={LIEUX[lieu].nom}><Icone n={lieu === 'maison' ? 'maison' : 'haltere'} /></i> : <i className="lieu" />}
                  <span className="deux-lignes"><b>{p.nom}</b><small>{oui && 'Actif · '}{n ? `${n} séance${n > 1 ? 's' : ''}` : p.plan.length ? 'Cardio' : 'Vide'}</small></span>
                  {oui && <Icone n="fait" />}
                </button>
              </LigneEnlevable>
            )
          })}
        </ul>
      </dialog>
      <Enlever ouvert={ouvert} base="programme/choisir" nom={vise?.nom} enlever={() => vise && supprimer(vise)} />
    </>
  )
}

function Nouveau({ d, cat, profil, ajouter, choisirNom }: Props & { cat: Catalogue; profil: Profil; choisirNom: (nom: string) => void }) {
  const n = tousLesProgrammes(d).length
  const propose = n ? `Programme ${n + 1}` : NOM_PROGRAMME
  const [nom, setNom] = useState(propose)
  const choisi = nom.trim().slice(0, 40) || propose
  const ouvrir = (page: 'ia' | 'hyrox') => {
    choisirNom(choisi === propose ? '' : choisi)
    remplacerPar(`programme/nouveau/${page}`)
  }
  const [incomplet, avertir] = useState(false)
  const proposer = () => {
    const programme = creerProgramme(profil, cat, Date.now(), [], d.genes, d.preferences)
    if (programme.seances.some((s) => !s.exercices.length)) return avertir(true)
    ajouter({ ...programme, nom: choisi })
  }
  return (
    <div className="pile">
      <Nom libelle="Nom du programme" valeur={nom} changer={setNom} />
      {/* qui a choisi « Hyrox » dans son profil n'a qu'une seule proposition : le vrai programme Hyrox */}
      {profil.objectif !== 'hyrox' && <button className="choix" onClick={proposer}><b>Proposé pour moi</b><span>{profil.jours} séances d’environ {profil.duree}&nbsp;min</span></button>}
      {incomplet && <p className="petit-texte" role="status">Pas assez d’exercices compatibles pour remplir chaque séance. Vérifie ton matériel ou choisis « Vide ».</p>}
      <button className="choix" onClick={() => ouvrir('hyrox')}><b>Hyrox</b><span>Les 8 ateliers, avec ou sans date</span></button>
      <button className="choix" onClick={() => ajouter(programmeVide(choisi, profil))}><b>Vide</b><span>Je crée mes séances</span></button>
      <button className="choix" onClick={() => ouvrir('ia')}><b>Créer avec une IA <small className="ia-beta">Bêta</small></b><span>Copie le prompt et colle la réponse</span></button>
      <ul className="liste"><Ligne nom="Gênes et douleurs" valeur={d.genes.length ? `${d.genes.length} zone${d.genes.length > 1 ? 's' : ''}` : 'Aucune'} vers="moi/genes" /></ul>
    </div>
  )
}

function NomGarde({ libelle, nom, garder }: { libelle: string; nom: string; garder: (x: string) => void }) {
  const [x, setX] = useState(nom)
  return <Nom libelle={libelle} valeur={x} changer={setX} garder={() => {
    if (x === nom) return
    const y = x.trim().slice(0, 40)
    if (!y) setX(nom)
    else if (y !== nom) garder(y)
  }} />
}

/** Les jours d'une séance ou d'un cardio, en deux ou trois mots. Une date seule n'est dite que s'il n'y a rien chaque semaine. */
function PucesJours({ prog, quoi }: { prog: Prog; quoi: Quoi }) {
  const l = joursDe(prog, quoi), dates = datesAVenir(prog, quoi, Date.now())
  const mots = l.length === 7 ? ['Tous les jours'] : l.length > 3 ? [`${l.length} jours`] : l.length ? l.map(court) : dates.length ? [majuscule(texteJourCourt(dates[0]))] : []
  return mots.length > 0 && <span className="puces-jours" aria-label={texteQuand(prog, quoi, Date.now())}>{mots.map((x) => <i key={x}>{x}</i>)}</span>
}

/** Le programme en cours : ce qu'il contient. Le calendrier est dans « Ma salle ». */
function UnProgramme({ ouvert, nombre, ...c }: Contexte & { ouvert: AEnlever; nombre: number }) {
  const { prog, cat, d, racine, profil, changer } = c, t = Date.now()
  const demande = aRedemander(d.genes, t), machines = cardiosDe(prog, t)
  const rang = (cle: string, nom: string, quoi: Quoi, detail: string, vers: string, gene = 0) => (
    <LigneEnlevable key={cle} id={cle} nom={nom} base={racine} ouvert={ouvert}>
      <a className="ligne" href={`#/${racine}/${vers}`}>
        <span className="deux-lignes"><b>{nom}</b><small>{detail}{gene > 0 && <span className="marque"> · <Icone n="info" />{gene} à ménager</span>}</small></span>
        <PucesJours prog={prog} quoi={quoi} />
        <Icone n="droite" />
      </a>
    </LigneEnlevable>
  )
  // les mêmes effets, et les mêmes mots, que « Supprimer » dans une séance ou « Enlever » dans un cardio
  const seance = prog.seances.find((s) => s.id === ouvert?.id), cardio = machines.find((x) => x.cardio === ouvert?.id)
  const enlever = () => {
    if (seance) changer(enleverSeance(prog, seance.id), `« ${seance.nom} » supprimée.`)
    else if (cardio) changer(enleverCardio(prog, cardio.cardio, t), `${nomCardio(cat.get(cardio.cardio)!.nom)} enlevé.`)
    retour('programme')
  }
  const sans = (quoi: Quoi) => !joursDe(prog, quoi).length && !datesAVenir(prog, quoi, t).length, n = prog.seances.length + machines.length
  return (
    <Ecran fixe titre="Programme" classe="compact mon-programme" memoire={racine} action={<Creation nombre={nombre} />}>
      <MesProgrammes prog={prog} nombre={nombre} />
      {prog.hyrox && <EtatCourse {...c} />}
      <Avis prog={prog} cat={cat} profil={profil} />
      {demande && <ul className="liste"><Ligne nom={`${nomGene(demande)}\u00a0: toujours gêné\u00a0?`} vers={`moi/genes/${cleGene(demande)}`} /></ul>}
      {n === 0 && <Vide n="haltere">Ajoute ta première séance.</Vide>}
      {n > 0 && <h2>Mes séances</h2>}
      {n > 0 && (
        <ul className="liste defile">
          {prog.seances.map((s) => {
            const detail = [
              seancePrete(s) ? `${minutes(s, cat, d.preferences.mode, d.preferences.tempo)} min` : 'À compléter',
              aAdapter(prog.hyrox, s) && 'À adapter',
              sans({ seance: s.id }) && 'sans jour',
            ].filter(Boolean).join(' · ')
            return rang(s.id, s.nom, { seance: s.id }, detail, `seance/${s.id}`, s.exercices.filter((l) => geneDe(cat.get(l.exercice)!, d.genes)).length)
          })}
          {machines.map((x) => rang(x.cardio, nomCardio(cat.get(x.cardio)!.nom), x, `${x.minutes}\u00a0min`, `cardio/${x.cardio}`))}
          {prog.hyrox && <CourseComplete {...c} />}
        </ul>
      )}
      <Enlever ouvert={ouvert} base="programme" nom={seance?.nom ?? (cardio && nomCase(cardio, prog, cat))} enlever={enlever} />
      <div className="deux">
        {prog.seances.length < LIMITES.seances && <a className="secondaire" href={`#/${racine}/creer`}><Icone n="plus" />Séance</a>}
        <a className="secondaire" href={`#/${racine}/ajout`}><Icone n="plus" />Cardio</a>
      </div>
    </Ecran>
  )
}

/** À part de la semaine : on ne la fait pas toutes les semaines. */
function CourseComplete({ prog, profil, cat, d, racine }: Contexte) {
  const h = prog.hyrox!
  const m = meilleure(comparables({ qui: h.qui, division: h.division, maison: versionMaison(profil, cat) }, d.historique))
  return (
      <li><a className="ligne" href={`#/${racine}/complete`}><span className="deux-lignes"><b>Course complète</b><small>{m ? `Meilleur temps ${texteTemps(totalDe(m))}` : '8 × 1\u00a0km et 8 ateliers'}</small></span><Icone n="droite" /></a></li>
  )
}

/** Une seule ligne, la plus utile, pour cette semaine. Jamais un blocage. */
function Avis({ prog, cat, profil }: Pick<Contexte, 'prog' | 'cat' | 'profil'>) {
  const r = recuperation(prog, cat, Date.now())
  const noms = (l: Muscle[]) => l.slice(0, 3).map((m) => MUSCLES[m].toLowerCase()).join(', ') + (l.length > 3 ? '…' : '')
  const oublies = !prog.hyrox && prog.seances.some((s) => s.exercices.length) ? musclesOublies(prog, cat, profil) : []
  const texte = sansJour(prog, Date.now()) && prog.seances.some((s) => s.exercices.length) ? 'Choisis les jours ici ou une date dans Ma salle' : r.muscles.length ? `2 jours de suite : ${noms(r.muscles)}` : r.sansRepos ? 'Aucun jour de repos' : oublies.length ? `Jamais travaillés : ${noms(oublies)}` : ''
  return texte ? <p className="avis"><Icone n="info" />{texte}</p> : null
}

function Plus({ prog, d, racine, changer, dupliquer, supprimer }: Contexte) {
  const plein = tousLesProgrammes(d).length >= LIMITES.programmes
  const pleines = prog.seances.some((s) => s.exercices.length)
  return (
    <Feuille titre={`Options · ${prog.nom}`} fermer="programme">
      <NomGarde libelle="Nom du programme" nom={prog.nom} garder={(nom) => changer({ ...prog, nom })} />
      <ul className="liste">
        {pleines && <Ligne nom="Séries et repos du programme" vers={`${racine}/reglages`} />}
        {pleines && <Ligne nom="Placer les séances pour moi" onClick={() => { changer(proposerJours(prog, Date.now()), 'Séances placées.'); retour('programme') }} />}
        {!plein && <Ligne nom="Copier" onClick={() => dupliquer(prog)} />}
      </ul>
      <ul className="liste"><Ligne nom="Supprimer" ton="danger" onClick={() => supprimer(prog)} /></ul>
    </Feuille>
  )
}

/** Avant de partir : Libre ou Guidé pour une séance, la durée pour un cardio. */
export function Lancer({ d, prog, cat, seance: s, cardio, fermer, demarrer, changerPreferences }: Pick<Contexte, 'd' | 'prog' | 'cat' | 'demarrer' | 'changerPreferences'> & { seance?: Seance; cardio?: string; fermer: string }) {
  const [duree, setDuree] = useState(() => cardiosDe(prog, Date.now()).find((c) => c.cardio === cardio)?.minutes ?? 20)
  const p = d.preferences, borne = (x: number) => Math.max(TEMPO.min, Math.min(TEMPO.max, x))
  const titre = s ? s.nom : nomCardio(cat.get(cardio!)!.nom)
  const repere = s && !prog.hyrox && repereDebutant(s, cat, d, Date.now())
  return (
    <Feuille titre={titre} fermer={fermer} bouton="Fermer" pied={<button className="principal" onClick={() => demarrer(s ?? seanceCardio(cardio!, duree, cat))}><Icone n="jouer" />Commencer</button>}>
      {s ? (
        <>
          <Segments nom="Mode" valeur={p.mode} choix={[['libre', 'Libre'], ['guide', 'Guidé']]} choisir={(mode) => changerPreferences({ ...p, mode })} />
          <p className="legende-mode">{p.mode === 'libre' ? 'Comment valider une série ?' : 'Les bips donnent le rythme. Comment arrêter une série ?'}</p>
          <Segments nom="Zone tactile de la série" valeur={p.toucherEcran ? 'ecran' : 'bouton'} choix={[['bouton', 'Bouton seul'], ['ecran', 'Tout l’écran']]} choisir={(zone) => changerPreferences({ ...p, toucherEcran: zone === 'ecran' })} />
          <p className="legende-mode">{p.mode === 'libre' ? 'Quels poids et répétitions te proposer ?' : 'Quels poids te proposer ?'}</p>
          <Segments nom="Valeurs proposées" valeur={p.depart ?? 'programme'} choix={[['programme', 'Programme'], ['derniere', 'Dernière séance']]} choisir={(x) => { const { depart: _, ...reste } = p; changerPreferences(x === 'derniere' ? { ...reste, depart: 'derniere' } : reste) }} />
          {repere && <p className="repere-debutant">{repere}</p>}
          {p.mode === 'guide' && <div className="groupe"><Compteur nom="Vitesse de répétition" texte={`${texteNombre(p.tempo)}\u00a0s`} valeur={p.tempo} min={TEMPO.min} max={TEMPO.max} pas={TEMPO.pas} changer={(x) => changerPreferences({ ...p, tempo: borne(x) })} /></div>}
        </>
      ) : <div className="groupe"><Compteur nom="Durée pour cette séance" texte={`${duree}\u00a0min`} valeur={duree} min={CARDIO_MINUTES.min} max={CARDIO_MINUTES.max} pas={CARDIO_MINUTES.pas} changer={setDuree} /></div>}
    </Feuille>
  )
}


function UneSeance({ prog, cat, seance: s, changer, d, racine, ordre, ouvert, demarrer, profil }: Contexte & { seance: Seance; ordre: boolean; ouvert: AEnlever }) {
  const base = `${racine}/seance/${s.id}`
  const n = s.exercices.length
  const visee = s.exercices.find((l) => l.id === ouvert?.id), nomVise = visee && cat.get(visee.exercice)!.nom
  const renommer = (nom: string) => changer(changerSeance(prog, s.id, (y) => ({ ...y, nom })))
  const deplacer = (i: number, sens: 1 | -1) => changer(changerSeance(prog, s.id, (y) => ({ ...y, exercices: bouger(y.exercices, i, sens) })))
  const supprimer = () => {
    changer(enleverSeance(prog, s.id), `« ${s.nom} » supprimée.`)
    retour('programme')
  }
  return (
    <Ecran fixe titre={s.nom} retour={ordre ? base : 'programme'} classe="compact exercices-programme"
      nomme={ordre ? undefined : { nom: s.nom, libelle: 'Nom de la séance', changer: renommer }}
      action={ordre && <button className="ok" onClick={() => retour(base)}>OK</button>}
      pied={seancePrete(s) && !d.encours && !ordre && <DepartSeance s={s} d={d} cat={cat} demarrer={demarrer} vers={`#/${base}/lancer`} />}>
      {!ordre && <ChaqueSemaine prog={prog} quoi={{ seance: s.id }} basculer={(j, jours) => changer(poserSeance(prog, s.id, j, !jours.includes(j), Date.now()))} />}
      {!ordre && aAdapter(prog.hyrox, s) && <p className="petit-texte">À adapter · vérifie les ateliers manquants avant de commencer.</p>}
      {n === 0 && <Vide n="plus">Ajoute un exercice pour commencer.</Vide>}
      <ul className={`liste defile ${ordre ? 'a-bouton' : ''} ${n > 5 ? 'serree' : ''}`}>
        {s.exercices.map((l, i) => {
          const e = cat.get(l.exercice)!
          // un superset : une barre à gauche relie ses exercices, et son titre dit les tours et le repos
          const suit = enchaine(s.exercices, i), premier = !!l.groupe && s.exercices[i - 1]?.groupe !== l.groupe, lie = l.groupe ? `lie${suit ? ' suit' : ''}` : ''
          const tete = premier && `Superset · ${l.series} tour${l.series > 1 ? 's' : ''}${l.repos ? ` · repos ${texteRepos(l.repos)}` : ''}`
          const manque = !ordre && !possible(e, profil)
          const conseil = !ordre && !manque && proposer(l, e, d, Date.now(), cat)?.proposition
          const texte = <><Dessin id={e.id} /><span className="deux-lignes"><b>{e.nom}{n > 5 && <Marque t={geneDe(e, d.genes)} court />}</b><small>{ordre && premier && <em className="superset">Superset · </em>}{texteLigne(l.groupe ? { ...l, repos: 0 } : l, e)}</small>{n <= 5 && <Marque t={geneDe(e, d.genes)} />}{conseil && <small className="proposition">Proposition</small>}</span></>
          if (ordre) {
            return (
              <li key={l.id} className={lie}>
                <span className="ligne">{texte}</span>
                <button className="rond" aria-label={`Monter ${e.nom}`} disabled={i === 0} onClick={() => deplacer(i, -1)}><Icone n="haut" /></button>
                <button className="rond" aria-label={`Descendre ${e.nom}`} disabled={i === n - 1} onClick={() => deplacer(i, 1)}><Icone n="bas" /></button>
              </li>
            )
          }
          return <LigneEnlevable key={l.id} id={l.id} nom={e.nom} base={base} ouvert={ouvert} classe={lie}>
            {tete && <p className="superset">{tete}</p>}
            <a className="ligne" href={`#/${racine}/ligne/${s.id}/${l.id}`}>{texte}<Icone n="droite" /></a>
            {manque && <a className="materiel-manquant" href={`#/${racine}/remplacer/${s.id}/${l.id}`} aria-label={`Matériel manquant · Remplacer ${e.nom}`}>Matériel manquant <b>Remplacer</b></a>}
          </LigneEnlevable>
        })}
      </ul>
      <Enlever ouvert={ouvert} base={base} nom={visee && nomVise} enlever={() => { if (visee) changer(enleverLigne(prog, s.id, visee.id), `${nomVise} enlevé.`); retour(base) }} />
      {!ordre && <>
        <div className="deux outils-seance">
          {n < LIMITES.exercices && <a className="secondaire" href={`#/${racine}/ajouter/${s.id}`}><Icone n="plus" />Exercices</a>}
          {n > 1 && <a className="secondaire" href={`#/${base}/ordre`}><Icone n="ordre" />Changer l’ordre</a>}
        </div>
        <button type="button" className="texte-danger supprimer-seance" onClick={supprimer}><Icone n="poubelle" />Supprimer la séance</button>
      </>}
    </Ecran>
  )
}

function Reglages({ v, changer }: { v: Reglage; changer: (x: Partial<Reglage>) => void }) {
  const lim = LIMITES.quantite.rep
  return (
    <div className="groupe">
      <Compteur nom="Séries" texte={String(v.series)} valeur={v.series} min={1} max={LIMITES.series} pas={1} changer={(series) => changer({ series })} />
      <Compteur nom="Répétitions" texte={String(v.reps)} valeur={v.reps} min={1} max={lim} pas={1} changer={(reps) => changer({ reps })} />
      <Compteur nom="Repos" texte={texteRepos(v.repos)} valeur={v.repos} min={0} max={LIMITES.repos} pas={15} changer={(repos) => changer({ repos })} />
    </div>
  )
}

function ToutRegler({ prog, cat, profil, changer }: Contexte) {
  const [r, setR] = useState(REGLAGES[profil.objectif])
  return (
    <Ecran titre="Séries et repos" retour="programme" classe="compact" pied={<button className="principal" onClick={() => { changer(toutRegler(prog, cat, r), 'Réglages appliqués.'); retour('programme') }}>Appliquer à tout</button>}>
      <h2>Gros exercices</h2>
      <Reglages v={r.gros} changer={(x) => setR({ ...r, gros: { ...r.gros, ...x } })} />
      <h2>Petits exercices</h2>
      <Reglages v={r.petit} changer={(x) => setR({ ...r, petit: { ...r.petit, ...x } })} />
    </Ecran>
  )
}
