import { useEffect, useRef, useState } from 'react'
import type { Donnees } from '../donnees/base'
import { poidsPropose } from '../donnees/coach'
import { catalogue, MUSCLES, type Catalogue, type Muscle, type Perso } from '../donnees/exercices'
import { LIEUX, type Profil } from '../donnees/profil'
import { bouger, changerSeance, creerProgramme, enchaine, enleverLigne, enleverSeance, lieuDe, LIMITES, minutes, musclesOublies, NOM_PROGRAMME, programmeVide, REGLAGES, texteLigne, texteRepos, toutRegler, type Ligne as LigneProg, type Programme as Prog, type Seance } from '../donnees/programme'
import { comparables, meilleure, texteTemps, totalDe } from '../donnees/course'
import { aRedemander, cleGene, geneDe, nomGene } from '../donnees/genes'
import { versionMaison, type Hyrox } from '../donnees/hyrox'
import { TEMPO, texteNombre, type Preferences } from '../donnees/seance'
import { CARDIO_MINUTES, cardiosDe, court, datesAVenir, enleverCardio, joursDe, nomCardio, nomCase, poserSeance, proposerJours, recuperation, sansJour, seanceCardio, texteJourCourt, texteQuand, type Quoi } from '../donnees/semaine'
import { remplacerPar, retour } from '../navigation'
import { defile, Compteur, Ecran, Feuille, Icone, Ligne, Rond, Segments, Vide } from './Cadre'
import { Apercu, aUnApercu } from './Apercu'
import { LancerCourse } from './CourseHyrox'
import { Dessin } from './Dessin'
import { Enlever, LigneEnlevable, lireEnlever, type AEnlever } from './Enlever'
import { Exercices } from './Exercices'
import { Marque } from './Genes'
import { EtatCourse, MaCourse, NouvelHyrox } from './Hyrox'
import { ChaqueSemaine, ChoisirCardio, majuscule, UnCardio } from './Semaine'
import { UnExercice } from './UnExercice'

export type Props = {
  d: Donnees
  page: string[]
  /** annulable : le message affiché avec le bouton « Annuler ». */
  changer: (p: Prog, annulable?: string) => void
  ajouter: (p: Prog) => void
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

/** L'écran du programme en cours. Un seul programme se montre à la fois : celui qu'on fait. Les autres sont dans la liste déroulante. */
export function Programme(props: Props) {
  const { d } = props
  // le nom écrit dans « Nouveau programme » suit jusqu'à l'écran Hyrox
  const [nomVoulu, setNomVoulu] = useState('')
  if (!d.profil) return <Ecran titre="Programme"><Vide n="calendrier" action={<a className="principal" href="#/questions/1">Commencer</a>}>Quelques questions, et ton programme est prêt.</Vide></Ecran>
  const cat = catalogue(d.perso), profil = d.profil, tous = tousLesProgrammes(d), prog = d.programme
  const neuf = { ...props, profil, cat, surHyrox: setNomVoulu }, [ou, ...suite] = props.page
  if (ou === 'nouveau' && suite[0] === 'hyrox' && tous.length < LIMITES.programmes) return <NouvelHyrox profil={profil} cat={cat} genes={d.genes} nomVoulu={nomVoulu} noms={tous.map((p) => p.nom)} ajouter={props.ajouter} ateliers={suite[1] === 'ateliers'} />
  if (!tous.length) return <Ecran titre="Programme"><div className="milieu-page"><Nouveau {...neuf} /></div></Ecran>
  const dessus = (
    <>
      {ou === 'choisir' && <Liste {...neuf} ouvert={lireEnlever(suite)} />}
      {ou === 'nouveau' && <Feuille titre="Nouveau programme" bouton="Annuler" fermer="programme"><Nouveau {...neuf} /></Feuille>}
    </>
  )
  if (!prog) return <><Ecran titre="Programme" classe="compact"><EnCours /><Vide n="calendrier">Choisis le programme que tu veux suivre.</Vide></Ecran>{dessus}</>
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
        {props.page[4] === 'apercu' && aUnApercu(ligne.exercice) && <Apercu e={cat.get(ligne.exercice)!} d={d} fermer={`${c.racine}/ligne/${seance.id}/${ligne.id}`} changerPreferences={props.changerPreferences} renommer={props.renommer} />}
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
        {b === 'plus' && <PlusSeance {...c} seance={seance} />}
        {b === 'lancer' && <Lancer {...c} seance={seance} fermer={base} />}
      </>
    )
  }
  // le programme en cours, et ses panneaux
  return (
    <>
      <UnProgramme key={prog.id} {...c} ouvert={nom === 'enlever' ? lireEnlever(suite) : null} />
      {dessus}
      {nom === 'cardio' && a && cat.get(a)?.cardio && <UnCardio key={a} {...c} exercice={a} />}
      {nom === 'ajout' && <ChoisirCardio {...c} fermer="programme" choisir={(x) => remplacerPar(`${c.racine}/cardio/${x}`)} />}
      {nom === 'plus' && <Plus {...c} />}
      {nom === 'course' && prog.hyrox && <MaCourse {...c} />}
      {nom === 'complete' && prog.hyrox && <LancerCourse {...c} />}
    </>
  )
}

/** Toujours dans l'ordre de création : cocher un programme ne le fait pas sauter de place. */
export const tousLesProgrammes = (d: Donnees): Prog[] => {
  const rang = (p: Prog) => (p.id === 'principal' ? '' : p.id)
  return [...(d.programme ? [d.programme] : []), ...d.autres].sort((a, b) => (rang(a) < rang(b) ? -1 : 1))
}

/** Le nom du programme en cours, avec sa flèche : toucher ouvre la liste. */
const EnCours = ({ prog }: { prog?: Prog }) => <a className="en-cours-prog" href="#/programme/choisir" aria-haspopup="listbox" aria-label={prog ? `Programme en cours : ${prog.nom}. Changer` : 'Choisir un programme'}><span>{prog && <small>En cours</small>}<b>{prog?.nom ?? 'Choisis un programme'}</b></span><Icone n="bas" /></a>

/** La liste déroulante. Toucher un programme le choisit : ses séances s'affichent, et le calendrier de « Ma salle » suit. Une touche longue pour l'enlever. */
function Liste({ d, utiliser, supprimer, ouvert }: Props & { ouvert: AEnlever }) {
  const f = useRef<HTMLDialogElement>(null), l = tousLesProgrammes(d), actuel = d.programme, vise = ouvert && l.find((p) => p.id === ouvert.id)
  const fermer = () => retour('programme')
  useEffect(() => {
    // elle se déroule de l'endroit même où l'on a touché
    const x = f.current!, champ = document.querySelector('.ecran .en-cours-prog')?.getBoundingClientRect()
    if (champ) { x.style.top = `${champ.top}px`; x.style.left = `${champ.left}px`; x.style.width = `${champ.width}px`; x.style.maxHeight = `calc(100dvh - ${champ.top + 16}px)` }
    if (!x.open) x.showModal()
    x.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
    return () => x.close()
  }, [])
  return (
    <>
      <dialog ref={f} className="deroule" aria-label="Changer de programme" onCancel={(e) => { e.preventDefault(); fermer() }} onClick={(e) => { if (e.target === f.current) fermer() }}>
        <button type="button" className="en-cours-prog" aria-expanded onClick={fermer}><span>{actuel && <small>En cours</small>}<b>{actuel?.nom ?? 'Choisis un programme'}</b></span><Icone n="haut" /></button>
        <ul role="listbox" aria-label="Mes programmes">
          {l.map((p) => {
            const oui = p === actuel, lieu = lieuDe(p), n = p.seances.length
            return (
              <LigneEnlevable key={p.id} id={p.id} nom={p.nom} base="programme/choisir" ouvert={ouvert} classe={oui ? 'oui' : ''}>
                <button type="button" className="ligne" role="option" aria-selected={oui} onClick={() => { if (!oui) utiliser(p.id); fermer() }}>
                  {lieu ? <i className="lieu" role="img" aria-label={LIEUX[lieu].nom}><Icone n={lieu === 'maison' ? 'maison' : 'haltere'} /></i> : <i className="lieu" />}
                  <span className="deux-lignes"><b>{p.nom}</b><small>{n ? `${n} séance${n > 1 ? 's' : ''}` : p.plan.length ? 'Cardio' : 'Vide'}</small></span>
                  {oui && <Icone n="fait" />}
                </button>
              </LigneEnlevable>
            )
          })}
          {l.length < LIMITES.programmes && <li className="nouveau"><button type="button" className="ligne" onClick={() => remplacerPar('programme/nouveau')}><i className="lieu"><Icone n="plus" /></i><span className="nom-ligne">Nouveau programme</span></button></li>}
        </ul>
      </dialog>
      <Enlever ouvert={ouvert} base="programme/choisir" nom={vise?.nom} enlever={() => vise && supprimer(vise)} />
    </>
  )
}

/** Un nom, puis deux entrées : l'app propose, ou la personne crée tout. */
function Nouveau({ d, cat, profil, ajouter, surHyrox }: Props & { cat: Catalogue; profil: Profil; surHyrox: (nom: string) => void }) {
  const n = tousLesProgrammes(d).length
  const propose = n ? `Programme ${n + 1}` : NOM_PROGRAMME
  const [nom, setNom] = useState(propose)
  const choisi = nom.trim().slice(0, 40) || propose
  return (
    <div className="pile">
      <Nom valeur={nom} changer={setNom} />
      {/* qui a choisi « Hyrox » dans son profil n'a qu'une seule proposition : le vrai programme Hyrox */}
      {profil.objectif !== 'hyrox' && <button className="choix" onClick={() => ajouter({ ...creerProgramme(profil, cat, Date.now(), [], d.genes), nom: choisi })}><b>Proposé pour moi</b><span>Séances et jours prêts, à ajuster</span></button>}
      <button className="choix" onClick={() => { surHyrox(choisi === propose ? '' : choisi); remplacerPar('programme/nouveau/hyrox') }}><b>Hyrox</b><span>Les 8 ateliers, avec ou sans date</span></button>
      <button className="choix" onClick={() => ajouter(programmeVide(choisi, profil))}><b>Vide</b><span>Je crée mes séances</span></button>
      <ul className="liste"><Ligne nom="Gênes et douleurs" valeur={d.genes.length ? `${d.genes.length} zone${d.genes.length > 1 ? 's' : ''}` : 'Aucune'} vers="moi/genes" /></ul>
    </div>
  )
}

/** Un nom qu'on change en le touchant. garder : appelé quand on a fini d'écrire. */
export function Nom({ valeur, changer, garder }: { valeur: string; changer: (x: string) => void; garder?: () => void }) {
  return <input className="nom" aria-label="Nom" value={valeur} maxLength={40} autoComplete="off" enterKeyHint="done" onChange={(e) => changer(e.target.value)} onBlur={garder} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
}
function NomGarde({ nom, garder }: { nom: string; garder: (x: string) => void }) {
  const [x, setX] = useState(nom)
  return <Nom valeur={x} changer={setX} garder={() => {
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
function UnProgramme({ ouvert, ...c }: Contexte & { ouvert: AEnlever }) {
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
    <Ecran fixe titre="Programme" classe="compact mon-programme" memoire={racine} action={<Rond n="points" nom="Options du programme" vers={`${racine}/plus`} />}>
      <EnCours prog={prog} />
      {prog.hyrox && <EtatCourse {...c} />}
      <Avis prog={prog} cat={cat} profil={profil} />
      {demande && <ul className="liste"><Ligne nom={`${nomGene(demande)}\u00a0: toujours gêné\u00a0?`} vers={`moi/genes/${cleGene(demande)}`} /></ul>}
      {n === 0 && <Vide n="haltere">Ajoute ta première séance.</Vide>}
      {n > 0 && <h2>Mes séances</h2>}
      {n > 0 && (
        <ul className="liste defile">
          {prog.seances.map((s) => rang(s.id, s.nom, { seance: s.id }, [s.exercices.length ? `${minutes(s, cat)}\u00a0min` : 'Vide', sans({ seance: s.id }) && 'sans jour'].filter(Boolean).join(', '), `seance/${s.id}`, s.exercices.filter((l) => geneDe(cat.get(l.exercice)!, d.genes)).length))}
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
  const texte = sansJour(prog, Date.now()) && prog.seances.some((s) => s.exercices.length) ? 'Touche une séance pour choisir ses jours' : r.muscles.length ? `2 jours de suite : ${noms(r.muscles)}` : r.sansRepos ? 'Aucun jour de repos' : oublies.length ? `Jamais travaillés : ${noms(oublies)}` : ''
  return texte ? <p className="avis"><Icone n="info" />{texte}</p> : null
}

function Plus({ prog, d, racine, changer, dupliquer, supprimer }: Contexte) {
  const plein = tousLesProgrammes(d).length >= LIMITES.programmes
  const pleines = prog.seances.some((s) => s.exercices.length)
  return (
    <Feuille titre="Programme" fermer="programme">
      <NomGarde nom={prog.nom} garder={(nom) => changer({ ...prog, nom })} />
      <ul className="liste">
        {pleines && <Ligne nom="Séries et repos de tout" vers={`${racine}/reglages`} />}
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
  return (
    <Feuille titre={titre} fermer={fermer} bouton="Fermer" pied={<button className="principal" onClick={() => demarrer(s ?? seanceCardio(cardio!, duree, cat))}><Icone n="jouer" />Commencer</button>}>
      {s ? (
        <>
          <Segments nom="Mode" valeur={p.mode} choix={[['libre', 'Libre'], ['guide', 'Guidé']]} choisir={(mode) => changerPreferences({ ...p, mode })} />
          <p className="legende-mode">{p.mode === 'libre' ? 'Tu valides chaque série.' : 'Les bips donnent le rythme, sans les mains.'}</p>
          {p.mode === 'guide' && <div className="groupe"><Compteur nom="Vitesse de répétition" texte={`${texteNombre(p.tempo)}\u00a0s`} valeur={p.tempo} min={TEMPO.min} max={TEMPO.max} pas={TEMPO.pas} changer={(x) => changerPreferences({ ...p, tempo: borne(x) })} /></div>}
        </>
      ) : <div className="groupe"><Compteur nom="Durée" texte={`${duree}\u00a0min`} valeur={duree} min={CARDIO_MINUTES.min} max={CARDIO_MINUTES.max} pas={CARDIO_MINUTES.pas} changer={setDuree} /></div>}
    </Feuille>
  )
}

function UneSeance({ prog, cat, seance: s, changer, d, racine, ordre, ouvert }: Contexte & { seance: Seance; ordre: boolean; ouvert: AEnlever }) {
  const base = `${racine}/seance/${s.id}`
  const n = s.exercices.length
  const t = Date.now()
  const visee = s.exercices.find((l) => l.id === ouvert?.id), nomVise = visee && cat.get(visee.exercice)!.nom
  const deplacer = (i: number, sens: 1 | -1) => changer(changerSeance(prog, s.id, (y) => ({ ...y, exercices: bouger(y.exercices, i, sens) })))
  return (
    <Ecran fixe titre={s.nom} retour={ordre ? base : 'programme'} classe="compact exercices-programme"
      action={ordre ? <button className="ok" onClick={() => retour(base)}>OK</button> : <Rond n="points" nom="Options de la séance" vers={`${base}/plus`} />}
      pied={n > 0 && !d.encours && !ordre && <a className="principal" href={`#/${base}/lancer`}><Icone n="jouer" />Commencer</a>}>
      {!ordre && <ChaqueSemaine prog={prog} quoi={{ seance: s.id }} basculer={(j, jours) => changer(poserSeance(prog, s.id, j, !jours.includes(j), Date.now()))} />}
      {n === 0 && <Vide n="plus">Aucun exercice</Vide>}
      <ul className={`liste ${defile(n)} ${ordre ? 'a-bouton' : ''} ${n > 5 ? 'serree' : ''}`}>
        {s.exercices.map((l, i) => {
          const e = cat.get(l.exercice)!
          // un superset : une barre à gauche relie ses exercices, et son titre dit les tours et le repos
          const suit = enchaine(s.exercices, i), premier = !!l.groupe && s.exercices[i - 1]?.groupe !== l.groupe, lie = l.groupe ? `lie${suit ? ' suit' : ''}` : ''
          const tete = premier && `Superset · ${l.series} tour${l.series > 1 ? 's' : ''}${l.repos ? ` · repos ${texteRepos(l.repos)}` : ''}`
          const texte = <><Dessin id={e.id} /><span className="deux-lignes"><b>{e.nom}{n > 5 && <Marque t={geneDe(e, d.genes)} court />}</b><small>{ordre && premier && <em className="superset">Superset · </em>}{texteLigne(l.groupe ? { ...l, repos: 0 } : l, e, poidsPropose(l, e, d, t, cat))}</small>{n <= 5 && <Marque t={geneDe(e, d.genes)} />}</span></>
          if (ordre) {
            return (
              <li key={l.id} className={lie}>
                <span className="ligne">{texte}</span>
                <button className="rond" aria-label={`Monter ${e.nom}`} disabled={i === 0} onClick={() => deplacer(i, -1)}><Icone n="haut" /></button>
                <button className="rond" aria-label={`Descendre ${e.nom}`} disabled={i === n - 1} onClick={() => deplacer(i, 1)}><Icone n="bas" /></button>
              </li>
            )
          }
          return <LigneEnlevable key={l.id} id={l.id} nom={e.nom} base={base} ouvert={ouvert} classe={lie}>{tete && <p className="superset">{tete}</p>}<a className="ligne" href={`#/${racine}/ligne/${s.id}/${l.id}`}>{texte}<Icone n="droite" /></a></LigneEnlevable>
        })}
      </ul>
      <Enlever ouvert={ouvert} base={base} nom={visee && nomVise} enlever={() => { if (visee) changer(enleverLigne(prog, s.id, visee.id), `${nomVise} enlevé.`); retour(base) }} />
      {!ordre && n < LIMITES.exercices && <a className="secondaire" href={`#/${racine}/ajouter/${s.id}`}><Icone n="plus" />Exercices</a>}
    </Ecran>
  )
}

function PlusSeance({ prog, seance: s, changer, racine }: Contexte & { seance: Seance }) {
  const base = `${racine}/seance/${s.id}`
  return (
    <Feuille titre="Séance" fermer={base}>
      <NomGarde nom={s.nom} garder={(nom) => changer(changerSeance(prog, s.id, (y) => ({ ...y, nom })))} />
      {s.exercices.length > 1 && <ul className="liste"><Ligne nom="Changer l’ordre" onClick={() => remplacerPar(`${base}/ordre`)} /></ul>}
      <ul className="liste"><Ligne nom="Supprimer" ton="danger" onClick={() => { changer(enleverSeance(prog, s.id), `« ${s.nom} » supprimée.`); retour('programme') }} /></ul>
    </Feuille>
  )
}

type Valeurs = Pick<LigneProg, 'series' | 'min' | 'max' | 'repos'>
function Reglages({ v, changer }: { v: Valeurs; changer: (x: Partial<Valeurs>) => void }) {
  const lim = LIMITES.quantite.rep
  return (
    <div className="groupe">
      <Compteur nom="Séries" texte={String(v.series)} valeur={v.series} min={1} max={LIMITES.series} pas={1} changer={(series) => changer({ series })} />
      <Compteur nom="Répétitions, min" texte={String(v.min)} valeur={v.min} min={1} max={lim} pas={1} changer={(min) => changer({ min, max: Math.max(min, v.max) })} />
      <Compteur nom="Répétitions, max" texte={String(v.max)} valeur={v.max} min={1} max={lim} pas={1} changer={(max) => changer({ max, min: Math.min(max, v.min) })} />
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
