import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Donnees } from '../donnees/base'
import { poidsPropose, proposer } from '../donnees/coach'
import { catalogue, MUSCLES, pasPoids, PRECISIONS, precisionsDe, unOuDeux, type Catalogue, type Muscle, type Perso } from '../donnees/exercices'
import { LIEUX, type Profil } from '../donnees/profil'
import {
  bouger, changerLigne, changerSeance, coteDe, creerProgramme, ECHAUFFEMENTS, enchaine, enchainer, enleverLigne, enleverSeance, lieuDe, LIMITES, minutes, musclesOublies, NOM_PROGRAMME, programmeVide,
  reglable, REGLAGES, SAUTS, texteLigne, texteQuantite, texteRepos, toutRegler, type Ligne as LigneProg, type Programme as Prog, type Seance,
} from '../donnees/programme'
import type { Exercice } from '../donnees/exercices'
import { comparables, meilleure, texteTemps, totalDe } from '../donnees/course'
import { aRedemander, cleGene, geneDe, nomGene } from '../donnees/genes'
import { texteKg, versionMaison, type Hyrox } from '../donnees/hyrox'
import { BAISSES, chauffes, ecart, ENTRE, PARTS_CHAUFFE, poidsDesBaisses, TEMPO, texteCote, texteKilos, texteNombre, type Preferences } from '../donnees/seance'
import {
  CARDIO_MINUTES, cardiosDe, enDate, enleverCardio, etatSemaine, jourDe, JOURS_SEMAINE, journee, lireDate, lundi, nomCardio, nomCase, numeroJour, poserSeance, prevusSemaine, proposerJours, recuperation, sansJour, seanceCardio, texteJours, texteQuand, type Quoi,
} from '../donnees/semaine'
import { aller, remplacerPar, retour } from '../navigation'
import { Case, defile, Compteur, Ecran, Feuille, Icone, Ligne, Rond, Segments, Vide } from './Cadre'
import { Apercu, aUnApercu, VoirDessin } from './Apercu'
import { LancerCourse } from './CourseHyrox'
import { Dessin } from './Dessin'
import { Nombre, PAS_KG } from './Seance'
import { Enlever, LigneEnlevable, lireEnlever, type AEnlever } from './Enlever'
import { ChoixPartie, Exercices } from './Exercices'
import { Marque } from './Genes'
import { EtatCourse, MaCourse, NouvelHyrox } from './Hyrox'
import { Bande, ChaqueSemaine, ChoisirCardio, LeMois, lettre, UnCardio, UnJour } from './Semaine'

export type Props = {
  d: Donnees
  page: string[]
  /** annulable : le message affiché avec le bouton « Annuler ». */
  changer: (p: Prog, annulable?: string) => void
  ajouter: (p: Prog) => void
  utiliser: (id: string) => void
  dupliquer: (p: Prog) => void
  /** ou : l'écran où l'on reste ensuite. */
  supprimer: (p: Prog, ou?: string) => void
  changerPerso: (l: Perso[]) => Promise<void>
  renommer: (exercice: string, nom: string) => void
  changerPreferences: (p: Preferences) => void
  demarrer: (s: Seance) => void
  lancerCourse: (h: Hyrox) => void
}
/** racine : l'adresse du programme ouvert. */
export type Contexte = Props & { profil: Profil; prog: Prog; cat: Catalogue; racine: string }

export function Programme(props: Props) {
  const { d } = props
  // le nom écrit dans « Nouveau programme » suit jusqu'à l'écran Hyrox
  const [nomVoulu, setNomVoulu] = useState('')
  const dernier = useRef<string | null>(null)
  if (!d.profil) return <Ecran titre="Programme"><Vide n="calendrier" action={<a className="principal" href="#/questions/1">Commencer</a>}>Quelques questions, et ton programme est prêt.</Vide></Ecran>
  const cat = catalogue(d.perso), profil = d.profil
  const [ou, nom, a, b] = props.page
  const tous = tousLesProgrammes(d)
  const prog = tous.find((p) => p.id === ou)
  // pendant « Nouveau programme », celui qu'on avait ouvert le reste
  if (prog) dernier.current = prog.id
  else if (!ou) dernier.current = null
  if (ou === 'nouveau' && nom === 'hyrox' && tous.length < LIMITES.programmes) return <NouvelHyrox profil={profil} cat={cat} genes={d.genes} nomVoulu={nomVoulu} noms={tous.map((p) => p.nom)} ajouter={props.ajouter} ateliers={a === 'ateliers'} />
  if (!prog) {
    // sans adresse précise : celui qu'on suit, ou le seul qu'il y a
    const montre = tous.find((p) => p.id === dernier.current) ?? d.programme ?? (tous.length === 1 ? tous[0] : undefined)
    return (
      <>
        <Programmes {...props} profil={profil} cat={cat} surHyrox={setNomVoulu} montre={montre} enleve={lireEnlever(props.page)} jour={null} />
        {ou === 'nouveau' && tous.length > 0 && <Feuille titre="Nouveau programme" bouton="Annuler" fermer={dernier.current ? `programme/${dernier.current}` : 'programme'}><Nouveau {...props} profil={profil} cat={cat} surHyrox={setNomVoulu} /></Feuille>}
      </>
    )
  }
  const c: Contexte = { ...props, profil, prog, cat, racine: `programme/${prog.id}` }
  const seance = prog.seances.find((s) => s.id === a)
  const ligne = seance?.exercices.find((l) => l.id === b)
  const exo = props.page.at(-1) === 'exo', corps = props.page.at(-1) === 'muscle', apercu = props.page.at(-2) === 'apercu' ? props.page.at(-1) : undefined
  const cardio = !!a && !!cat.get(a)?.cardio

  // des écrans entiers
  if (nom === 'creer' && prog.seances.length < LIMITES.seances) return <Exercices {...c} exo={exo} corps={corps} apercu={apercu} />
  if (nom === 'ajouter' && seance) return <Exercices {...c} seance={seance} exo={exo} corps={corps} apercu={apercu} />
  if (nom === 'remplacer' && seance && ligne) return <Exercices {...c} seance={seance} ligne={ligne} exo={exo} corps={corps} apercu={apercu} />
  if (nom === 'superset' && seance && ligne) return <Superset key={ligne.id} {...c} seance={seance} ligne={ligne} />
  if (nom === 'mois') return <LeMois {...c} suite={props.page.slice(2)} />
  if (nom === 'reglages') return <ToutRegler {...c} />
  // une séance, et ses panneaux par-dessus
  if ((nom === 'seance' || nom === 'ligne' || nom === 'options' || nom === 'charges') && seance) {
    const base = `${c.racine}/seance/${seance.id}`
    return (
      <>
        <UneSeance key={seance.id} {...c} seance={seance} ordre={nom === 'seance' && b === 'ordre'} ouvert={nom === 'seance' ? lireEnlever(props.page.slice(3)) : null} />
        {nom === 'ligne' && ligne && <UneLigne key={ligne.id} {...c} seance={seance} ligne={ligne} />}
        {nom === 'ligne' && ligne && props.page[4] === 'apercu' && aUnApercu(ligne.exercice) && <Apercu e={cat.get(ligne.exercice)!} d={d} fermer={`${c.racine}/ligne/${seance.id}/${ligne.id}`} changerPreferences={props.changerPreferences} />}
        {nom === 'options' && ligne && <PlusLigne key={`o${ligne.id}`} {...c} seance={seance} ligne={ligne} />}
        {nom === 'charges' && ligne && <PoidsParSerie key={`c${ligne.id}`} {...c} seance={seance} ligne={ligne} />}
        {nom === 'seance' && b === 'plus' && <PlusSeance {...c} seance={seance} />}
        {nom === 'seance' && b === 'lancer' && <Lancer {...c} seance={seance} fermer={base} />}
      </>
    )
  }
  // tous les programmes, celui-ci ouvert, et ses panneaux
  return (
    <>
      <Programmes {...props} profil={profil} cat={cat} surHyrox={setNomVoulu} montre={prog} enleve={lireEnlever(props.page.slice(1))} jour={nom === 'jour' ? lireDate(a) : null} />
      {nom === 'jour' && lireDate(a) && <UnJour key={a} {...c} suite={props.page.slice(3)} base={c.racine} date={a} />}
      {nom === 'cardio' && cardio && <UnCardio key={a} {...c} exercice={a} />}
      {nom === 'ajout' && <ChoisirCardio {...c} fermer={c.racine} choisir={(x) => remplacerPar(`${c.racine}/cardio/${x}`)} />}
      {nom === 'plus' && <Plus {...c} />}
      {nom === 'course' && prog.hyrox && <MaCourse {...c} />}
      {nom === 'complete' && prog.hyrox && <LancerCourse {...c} />}
      {nom === 'lancer' && (seance || cardio) && <Lancer key={a} {...c} seance={seance} cardio={seance ? undefined : a} fermer={c.racine} />}
    </>
  )
}

/** Toujours dans l'ordre de création : cocher un programme ne le fait pas sauter de place. */
export const tousLesProgrammes = (d: Donnees): Prog[] => {
  const rang = (p: Prog) => (p.id === 'principal' ? '' : p.id)
  return [...(d.programme ? [d.programme] : []), ...d.autres].sort((a, b) => (rang(a) < rang(b) ? -1 : 1))
}

/**
 * Tous les programmes sur une seule page : un seul est ouvert, sous son nom, les autres tiennent sur une ligne.
 * montre : celui qui est ouvert. enleve : la ligne ouverte par une touche longue, un programme ou une chose du programme ouvert.
 */
function Programmes({ montre, enleve, jour, ...c }: Props & { profil: Profil; cat: Catalogue; surHyrox: (nom: string) => void; montre: Prog | undefined; enleve: AEnlever; jour: string | null }) {
  const { d, cat, utiliser, supprimer } = c, t = Date.now()
  const l = tousLesProgrammes(d), suivi = d.programme
  const ouvert = useRef<HTMLLIElement>(null), avant = useRef(montre?.id)
  useLayoutEffect(() => {
    // celui qu'on vient d'ouvrir se voit en entier, ou au moins depuis son nom
    const x = ouvert.current
    if (x && avant.current !== montre?.id) x.scrollIntoView({ block: x.offsetHeight > x.parentElement!.clientHeight ? 'start' : 'nearest' })
    avant.current = montre?.id
  }, [montre?.id])
  if (!l.length) return <Ecran titre="Programme"><div className="milieu-page"><Nouveau {...c} /></div></Ecran>
  const base = montre ? `programme/${montre.id}` : 'programme'
  const ce = suivi && !d.encours ? journee(suivi, d.historique, t).aFaire[0] : undefined
  // les mêmes effets, et les mêmes mots, que « Supprimer » dans une séance ou « Enlever » dans un cardio
  const vise = l.find((p) => p.id === enleve?.id), seance = montre?.seances.find((s) => s.id === enleve?.id), cardio = montre && cardiosDe(montre, t).find((x) => x.cardio === enleve?.id)
  const enlever = () => {
    if (vise) return supprimer(vise, vise === montre ? 'programme' : base)
    if (seance) c.changer(enleverSeance(montre!, seance.id), `« ${seance.nom} » supprimée.`)
    else if (cardio) c.changer(enleverCardio(montre!, cardio.cardio, t), `${nomCardio(cat.get(cardio.cardio)!.nom)} enlevé.`)
    retour(base)
  }
  return (
    <Ecran fixe titre="Programme" classe="compact" memoire={`programme ${montre?.id}`}
      action={l.length < LIMITES.programmes ? <Rond n="plus" nom="Nouveau programme" vers="programme/nouveau" ton="fort" /> : undefined}
      pied={ce && <a className="principal" href={`#/programme/${suivi!.id}/lancer/${'seance' in ce ? ce.seance : ce.cardio}`}><Icone n="jouer" /><span>{nomCase(ce, suivi!, cat)}</span></a>}>
      <ul className="programmes defile" role="radiogroup" aria-label="Programme suivi">
        {l.map((p) => {
          const oui = p.id === suivi?.id, ici = p === montre, lieu = lieuDe(p)
          // celui qu'on suit montre sa vraie semaine ; les autres, ce qui y revient
          const jours = [...new Set(oui ? prevusSemaine(p, t).map((x) => numeroJour(x.t)) : p.plan.map((x) => x.jour))].sort()
          const nom = <span className="nom-prog"><b>{p.nom}</b>{lieu && <i className="lieu" role="img" aria-label={LIEUX[lieu].nom}><Icone n={lieu === 'maison' ? 'maison' : 'haltere'} /></i>}{oui && <em>Suivi</em>}</span>
          return (
            <li key={p.id} ref={ici ? ouvert : undefined} className={oui ? 'suivi' : ''}>
              <LigneEnlevable en="div" id={p.id} nom={p.nom} base={base} ouvert={enleve} classe="tete-prog">
                {/* suivre un programme l'ouvre aussi : c'est lui qu'on vient de choisir */}
                <button role="radio" aria-checked={oui} aria-label={`Suivre ${p.nom}`} className="coche" onClick={() => { if (!oui) utiliser(p.id); if (!ici) remplacerPar(`programme/${p.id}`) }}><span>{oui && <Icone n="fait" />}</span></button>
                {ici ? <h2>{nom}</h2> : (
                  <button className="ouvrir" aria-expanded={false} onClick={() => remplacerPar(`programme/${p.id}`)}>
                    {nom}
                    <small>{jours.length ? texteJours(jours) : 'Aucun jour'}</small>
                    <Icone n="bas" />
                  </button>
                )}
                {ici && <Rond n="points" nom="Options du programme" vers={`programme/${p.id}/plus`} />}
              </LigneEnlevable>
              {ici && <UnProgramme key={p.id} {...c} prog={p} racine={`programme/${p.id}`} ouvert={enleve} jour={jour} />}
            </li>
          )
        })}
      </ul>
      <Enlever ouvert={enleve} base={base} nom={vise?.nom ?? seance?.nom ?? (cardio && nomCase({ ...cardio }, montre!, cat))} enlever={enlever} />
    </Ecran>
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

/** Ce qu'il y a dans un programme ouvert : sa semaine, puis ses séances et son cardio. */
function UnProgramme({ ouvert, jour, ...c }: Contexte & { ouvert: AEnlever; jour: string | null }) {
  const { prog, cat, d, racine, profil } = c
  const suivi = d.programme?.id === prog.id, t = Date.now()
  // la semaine affichée ; ouverte depuis l'accueil, celle du jour qu'on y a touché
  const [semaine, setSemaine] = useState(() => lundi(jour ? jourDe(jour) : t))
  const etats = suivi ? etatSemaine(prog, d.historique, t) : []
  const j = suivi && !d.encours ? journee(prog, d.historique, t) : null
  const id = (c: Quoi) => ('seance' in c ? c.seance : c.cardio)
  const manque = j?.manquee, demande = aRedemander(d.genes, t)
  const machines = cardiosDe(prog, t), cardios = machines.map((x) => x.cardio)
  const etatDe = (x: string) => {
    const l = etats.filter((e) => id(e.c) === x).map((e) => e.etat)
    return l.includes('aujourdhui') ? 'ce' : l.length > 0 && l.every((e) => e === 'fait' || e === 'passe') && l.includes('fait') ? 'fini' : ''
  }
  const rang = (cle: string, badge: ReactNode, nom: string, jours: string, detail: string, vers: string, gene = 0) => (
    <LigneEnlevable key={cle} id={cle} nom={nom} base={racine} ouvert={ouvert}>
      <a className="ligne" href={`#/${racine}/${vers}`}>
        {badge ? <span className={`badge ${etatDe(cle)}`} aria-hidden="true">{etatDe(cle) === 'fini' ? <Icone n="fait" /> : badge}</span> : <Dessin id={cle} taille="petit" />}
        <span className="deux-lignes"><b>{nom}</b><small>{[detail, jours].filter(Boolean).join(' · ')}{gene > 0 && <span className="marque"> · <Icone n="info" />{gene} à ménager</span>}</small></span>
        <Icone n="droite" />
      </a>
    </LigneEnlevable>
  )
  const nomDuCardio = (x: string) => nomCase(machines.find((y) => y.cardio === x)!, prog, cat)
  return (
    <div className="contenu-prog">
      <Bande prog={prog} cat={cat} d={d} suivi={suivi} semaine={semaine} changerSemaine={setSemaine} toucher={(x) => aller(`${racine}/jour/${enDate(x)}`)} />
      <Avis prog={prog} cat={cat} profil={profil} semaine={semaine} />
      {demande && <ul className="liste"><Ligne nom={`${nomGene(demande)}\u00a0: toujours gêné\u00a0?`} vers={`moi/genes/${cleGene(demande)}`} /></ul>}
      {prog.hyrox && <EtatCourse {...c} />}
      {manque && (
        <a className="manque" href={`#/${racine}/jour/${enDate(manque.t)}/${manque.id}`}>
          <span><small>Pas fait {JOURS_SEMAINE[numeroJour(manque.t)]}</small><b>{nomCase(manque, prog, cat)}</b></span>
          <Icone n="droite" />
        </a>
      )}
      {(prog.seances.length > 0 || cardios.length > 0) && (
        <ul className={`liste ${prog.seances.length + cardios.length > 3 ? 'serree' : ''}`}>
          {prog.seances.map((s) => rang(s.id, lettre(prog, s.id), s.nom, texteQuand(prog, { seance: s.id }, t), s.exercices.length ? `${minutes(s, cat)}\u00a0min` : 'Vide', `seance/${s.id}`, s.exercices.filter((l) => geneDe(cat.get(l.exercice)!, d.genes)).length))}
          {machines.map((x) => rang(x.cardio, null, nomDuCardio(x.cardio), texteQuand(prog, x, t), '', `cardio/${x.cardio}`))}
          {prog.hyrox && <CourseComplete {...c} />}
        </ul>
      )}
      <div className="deux">
        {prog.seances.length < LIMITES.seances && <a className="secondaire" href={`#/${racine}/creer`}><Icone n="plus" />Séance</a>}
        <a className="secondaire" href={`#/${racine}/ajout`}><Icone n="plus" />Cardio</a>
      </div>
    </div>
  )
}

/** À part de la semaine : on ne la fait pas toutes les semaines. */
function CourseComplete({ prog, profil, cat, d, racine }: Contexte) {
  const h = prog.hyrox!
  const m = meilleure(comparables({ qui: h.qui, division: h.division, maison: versionMaison(profil, cat) }, d.historique))
  return (
      <li><a className="ligne" href={`#/${racine}/complete`}><span className="badge" aria-hidden="true"><Icone n="chrono" /></span><span className="deux-lignes"><b>Course complète</b><small>{m ? `Meilleur temps ${texteTemps(totalDe(m))}` : '8 × 1\u00a0km et 8 ateliers'}</small></span><Icone n="droite" /></a></li>
  )
}

/** Une seule ligne, la plus utile, pour la semaine affichée. Jamais un blocage. */
function Avis({ prog, cat, profil, semaine }: Pick<Contexte, 'prog' | 'cat' | 'profil'> & { semaine: number }) {
  const r = recuperation(prog, cat, semaine)
  const noms = (l: Muscle[]) => l.slice(0, 3).map((m) => MUSCLES[m].toLowerCase()).join(', ') + (l.length > 3 ? '…' : '')
  const oublies = !prog.hyrox && prog.seances.some((s) => s.exercices.length) ? musclesOublies(prog, cat, profil) : []
  const texte = sansJour(prog, Date.now()) && prog.seances.some((s) => s.exercices.length) ? 'Touche un jour pour y placer une séance' : r.muscles.length ? `2 jours de suite : ${noms(r.muscles)}` : r.sansRepos ? 'Aucun jour de repos' : oublies.length ? `Jamais travaillés : ${noms(oublies)}` : ''
  return texte ? <p className="avis"><Icone n="info" />{texte}</p> : null
}

function Plus({ prog, d, racine, changer, dupliquer, supprimer }: Contexte) {
  const plein = tousLesProgrammes(d).length >= LIMITES.programmes
  const pleines = prog.seances.some((s) => s.exercices.length)
  return (
    <Feuille titre="Programme" fermer={racine}>
      <NomGarde nom={prog.nom} garder={(nom) => changer({ ...prog, nom })} />
      <ul className="liste">
        <Ligne nom="Voir le mois" vers={`${racine}/mois`} />
        {pleines && <Ligne nom="Séries et repos de tout" vers={`${racine}/reglages`} />}
        {pleines && <Ligne nom="Placer les séances pour moi" onClick={() => { changer(proposerJours(prog, Date.now()), 'Séances placées.'); retour(racine) }} />}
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
    <Ecran fixe titre={s.nom} retour={ordre ? base : racine} classe="compact"
      action={ordre ? <button className="ok" onClick={() => retour(base)}>OK</button> : <Rond n="points" nom="Options de la séance" vers={`${base}/plus`} />}
      pied={n > 0 && !d.encours && !ordre && <a className="principal" href={`#/${base}/lancer`}><Icone n="jouer" />Commencer</a>}>
      {!ordre && <ChaqueSemaine prog={prog} quoi={{ seance: s.id }} basculer={(j, jours) => changer(poserSeance(prog, s.id, j, !jours.includes(j), Date.now()))} />}
      {n === 0 && <Vide n="plus">Aucun exercice</Vide>}
      <ul className={`liste ${defile(n)} ${ordre ? 'a-bouton' : ''} ${n > 5 ? 'serree' : ''}`}>
        {s.exercices.map((l, i) => {
          const e = cat.get(l.exercice)!
          // un superset : une barre à gauche relie ses exercices, et le repos n'est écrit que sur le dernier
          const suit = enchaine(s.exercices, i), premier = !!l.groupe && s.exercices[i - 1]?.groupe !== l.groupe, lie = l.groupe ? `lie${suit ? ' suit' : ''}` : ''
          const texte = <><Dessin id={e.id} /><span className="deux-lignes"><b>{e.nom}{n > 5 && <Marque t={geneDe(e, d.genes)} court />}</b><small>{premier && <em className="superset">Superset · </em>}{texteLigne(suit ? { ...l, repos: 0 } : l, e, poidsPropose(l, e, d, t, cat))}</small>{n <= 5 && <Marque t={geneDe(e, d.genes)} />}</span></>
          if (ordre) {
            return (
              <li key={l.id} className={lie}>
                <span className="ligne">{texte}</span>
                <button className="rond" aria-label={`Monter ${e.nom}`} disabled={i === 0} onClick={() => deplacer(i, -1)}><Icone n="haut" /></button>
                <button className="rond" aria-label={`Descendre ${e.nom}`} disabled={i === n - 1} onClick={() => deplacer(i, 1)}><Icone n="bas" /></button>
              </li>
            )
          }
          return <LigneEnlevable key={l.id} id={l.id} nom={e.nom} base={base} ouvert={ouvert} classe={lie}><a className="ligne" href={`#/${racine}/ligne/${s.id}/${l.id}`}>{texte}<Icone n="droite" /></a></LigneEnlevable>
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
      <ul className="liste"><Ligne nom="Supprimer" ton="danger" onClick={() => { changer(enleverSeance(prog, s.id), `« ${s.nom} » supprimée.`); retour(racine) }} /></ul>
    </Feuille>
  )
}

type Valeurs = Pick<LigneProg, 'series' | 'min' | 'max' | 'repos' | 'entre'>
function Reglages({ v, e, superset, changer, children }: { superset?: boolean; v: Valeurs; e?: Exercice; changer: (x: Partial<Valeurs>) => void; children?: ReactNode }) {
  const u = e?.unite ?? 'rep'
  const lim = LIMITES.quantite[u]
  const pas = u === 'rep' ? 1 : u === 's' ? (v.max >= 120 ? 30 : 5) : v.max >= 200 ? 50 : 5
  const mot = u === 'rep' ? 'Répétitions' : u === 's' ? 'Durée' : 'Distance'
  const t = (x: number) => texteQuantite(x, x, u)
  const bas = u === 'rep' ? 1 : 5
  return (
    <div className={`groupe ${superset ? 'six-lignes' : ''}`}>
      {children}
      <Compteur nom={superset ? 'Tours' : 'Séries'} texte={String(v.series)} valeur={v.series} min={1} max={LIMITES.series} pas={1} changer={(series) => changer({ series })} />
      <Compteur nom={`${mot}, min`} texte={t(v.min)} valeur={v.min} min={bas} max={lim} pas={pas} changer={(min) => changer({ min, max: Math.max(min, v.max) })} />
      <Compteur nom={`${mot}, max`} texte={t(v.max)} valeur={v.max} min={bas} max={lim} pas={pas} changer={(max) => changer({ max, min: Math.min(max, v.min) })} />
      {superset && <Compteur nom="Entre les exercices" detail="en Guidé" texte={texteRepos(v.entre ?? ENTRE.depart)} valeur={v.entre ?? ENTRE.depart} min={ENTRE.min} max={ENTRE.max} pas={ENTRE.pas} changer={(entre) => changer({ entre })} />}
      <Compteur nom={superset ? 'Repos du tour' : 'Repos'} texte={texteRepos(v.repos)} valeur={v.repos} min={0} max={LIMITES.repos} pas={15} changer={(repos) => changer({ repos })} />
    </div>
  )
}

function UneLigne({ prog, cat, seance: s, ligne: l, changer, renommer, changerPerso, d, racine }: Contexte & { seance: Seance; ligne: LigneProg }) {
  const e = cat.get(l.exercice)!
  const base = `${racine}/seance/${s.id}`
  const t = Date.now(), conseil = proposer(l, e, d, t, cat), gene = geneDe(e, d.genes)
  return (
    <Feuille titre={e.nom} fermer={base} renommer={e.perso ? (x) => renommer(e.id, x) : undefined}>
      <div className="presente">{aUnApercu(e.id) ? <VoirDessin e={e} taille="grand" vers={`${racine}/ligne/${s.id}/${l.id}/apercu`} /> : <Dessin id={e.id} taille="grand" />}{(conseil || e.consigne) && <p className={conseil ? 'conseil' : 'consigne'}>{!conseil && gene ? `${gene.zones}\u00a0: ${gene.evite ? 'à éviter' : 'vas-y doucement'}. ` : ''}{conseil ? conseil.texte : e.consigne}{l.kg ? ` Charge officielle\u00a0: ${texteKg(e.id, l.kg)}.` : ''}</p>}</div>
      <Reglages v={l} e={e} superset={!!l.groupe} changer={(x) => changer(changerLigne(prog, s.id, l.id, x))}>
        {e.charge && (l.ecarts
          ? <a className="ligne" href={`#/${racine}/charges/${s.id}/${l.id}`}><span>Poids</span><em>{texteCharge(l, poidsPropose(l, e, d, t, cat))}</em><Icone n="droite" /></a>
          : <PoidsPrevu e={e} valeur={poidsPropose(l, e, d, t, cat)} changer={(poids) => changer(changerLigne(prog, s.id, l.id, { poids }))} deux={l.deux} changerDeux={unOuDeux(e) && !l.kg ? (deux) => changer(changerLigne(prog, s.id, l.id, { deux })) : undefined} />)}
      </Reglages>
      {!reglable(l, e) && <SaPartie e={e} perso={d.perso} changer={changerPerso} />}
      {reglable(l, e) && <ul className="liste"><Ligne nom="Options" valeur={texteOptions(l, e)} vers={`${racine}/options/${s.id}/${l.id}`} /></ul>}
      <div className="outils">
        {s.exercices.length > 1 && <a className={`secondaire ${l.groupe ? 'oui' : ''}`} href={`#/${racine}/superset/${s.id}/${l.id}`}><Icone n="lien" />Superset</a>}
        <a className="secondaire" href={`#/${racine}/remplacer/${s.id}/${l.id}`}><Icone n="echange" />Remplacer</a>
        <button className="secondaire danger" onClick={() => { changer(enleverLigne(prog, s.id, l.id), `${e.nom} enlevé.`); retour(base) }}><Icone n="poubelle" />Enlever</button>
      </div>
    </Feuille>
  )
}

/** On part d'un exercice et on coche ceux qui s'enchaînent avec lui. Le même écran sert à les séparer. */
function Superset({ prog, cat, seance: s, ligne: l, changer, racine }: Contexte & { seance: Seance; ligne: LigneProg }) {
  const avant = l.groupe ? s.exercices.filter((x) => x.groupe === l.groupe && x.id !== l.id).map((x) => x.id) : []
  const [ids, setIds] = useState(avant)
  const base = `${racine}/seance/${s.id}`, n = ids.length + 1, plein = n >= LIMITES.superset
  return (
    <Ecran fixe titre="Superset" retour={`${racine}/ligne/${s.id}/${l.id}`}
      pied={<button className="principal" disabled={n < 2 && !avant.length} onClick={() => { changer(enchainer(prog, s.id, l.id, ids)); retour(base) }}>{n > 1 ? `Enchaîner ${n} exercices` : avant.length ? 'Séparer les exercices' : 'Choisis un exercice'}</button>}>
      <p className="petit-texte">2 ou 3 exercices à la suite, puis le repos.</p>
      <ul className={`liste a-bouton ${defile(s.exercices.length)}`}>
        {s.exercices.map((x) => {
          const e = cat.get(x.exercice)!, ici = x.id === l.id, oui = ici || ids.includes(x.id)
          return (
            <li key={x.id}>
              <button className="ligne" role="checkbox" aria-checked={oui} disabled={!oui && plein} aria-disabled={ici} onClick={() => !ici && setIds(oui ? ids.filter((y) => y !== x.id) : [...ids, x.id])}>
                <Dessin id={e.id} /><span className="deux-lignes"><b>{e.nom}</b>{!oui && x.groupe && <small>Déjà dans un superset</small>}</span><Case oui={oui} />
              </button>
            </li>
          )
        })}
      </ul>
    </Ecran>
  )
}

/** Un exercice créé avant : on peut dire plus tard quelle partie il travaille. */
function SaPartie({ e, perso, changer }: { e: Exercice; perso: Perso[]; changer: (l: Perso[]) => Promise<void> }) {
  if (!e.perso || !precisionsDe(e.muscles[0]).length) return null
  const poser = (x: Perso, precis?: Perso['precis']): Perso => { const { precis: _, ...reste } = x; return precis ? { ...reste, precis } : reste }
  return <div className="groupe"><ChoixPartie muscle={e.muscles[0]} partie={e.precis[0]} changer={(precis) => { changer(perso.map((x) => (x.id === e.id ? poser(x, precis) : x))).catch(() => {}) }} /></div>
}

/** Ce qui est réglé, en deux mots, pour ne pas devoir ouvrir. */
const texteOptions = (l: LigneProg, e: Exercice) => [e.perso && e.precis[0] && PRECISIONS[e.precis[0]].nom.toLowerCase(), l.echauffement && 'échauffement', l.drop && 'drop set', l.cote && texteCote(l.cote)].filter(Boolean).join(', ')

/** Un choix à cocher, sur une ligne. */
const Cocher = ({ nom, oui, basculer }: { nom: string; oui: boolean; basculer: () => void }) => <button type="button" className="ligne" role="switch" aria-checked={oui} onClick={basculer}><span className="nom-ligne">{nom}</span><Case oui={oui} /></button>

/** Les réglages facultatifs d'un exercice : tant qu'on n'y touche pas, rien ne change. */
function PlusLigne({ prog, cat, seance: s, ligne: l, changer, changerPerso, d, racine }: Contexte & { seance: Seance; ligne: LigneProg }) {
  const e = cat.get(l.exercice)!, r = reglable(l, e), poser = (x: Partial<LigneProg>) => changer(changerLigne(prog, s.id, l.id, x))
  const kg = poidsPropose(l, e, d, Date.now(), cat), n = l.echauffement ?? 0, pas = l.saut ?? pasPoids(e), cote = coteDe(e)
  if (!r) return null
  const chauffe = chauffes(n, kg, e), b = l.drop?.baisses ?? 0
  // la baisse part du poids de la dernière série, qui peut avoir le sien
  const depart = kg === null ? null : Math.max(0, arrondi(kg + ecart(l, l.series - 1)))
  return (
    <Feuille titre={e.nom} fermer={`${racine}/ligne/${s.id}/${l.id}`}>
      <SaPartie e={e} perso={d.perso} changer={changerPerso} />
      {r.charge && (
        <>
          <div className="groupe"><Compteur nom="Échauffement" texte={n ? String(n) : 'Aucun'} valeur={n} min={0} max={ECHAUFFEMENTS} pas={1} changer={(x) => poser({ echauffement: x || undefined })} /></div>
          {n > 0 && <p className="petit-texte">{kg === null ? 'La moitié du poids du jour, puis plus lourd.' : `${chauffe.map((c) => `${texteKilos(c.poids!, l.deux)}\u00a0×\u00a0${c.nombre}`).join(', puis ')} (${PARTS_CHAUFFE.slice(0, n).map((x) => `${x.part * 100}\u00a0%`).join(', ')} du poids).`} Repos d’une minute au plus. Ne compte pas dans tes résultats.</p>}
          <div className="groupe drop">
            <Compteur nom="Drop set" texte={b ? `${b} baisse${b > 1 ? 's' : ''}` : 'Aucun'} valeur={b} min={0} max={BAISSES} pas={1} changer={(x) => poser({ drop: x ? { ...l.drop, baisses: x as 1 | 2 } : undefined })} />
          </div>
          {b > 0 && l.series > 1 && <Segments nom="Quand baisser" valeur={l.drop?.chaque ? 'chaque' : 'derniere'} choix={[['derniere', 'Dernière série'], ['chaque', 'Chaque série']]} choisir={(x) => poser({ drop: { baisses: b as 1 | 2, ...(x === 'chaque' && { chaque: true as const }) } })} />}
          {b > 0 && <p className="petit-texte">{depart ? `${[depart, ...poidsDesBaisses(depart, b)].map((x) => texteKilos(x, l.deux)).join(', puis ')}, sans repos` : 'Plus léger, sans repos'}{'\u00a0: 20\u00a0% de moins à chaque baisse, au demi-kilo.'}</p>}
          <h3>Quand tu progresses</h3>
          <Segments nom="Saut de poids" valeur={String(pas)} choix={SAUTS.map((x) => [String(x), `+${texteNombre(x)}\u00a0kg`] as const)} choisir={(x) => poser({ saut: Number(x) === pasPoids(e) ? undefined : Number(x) })} />
        </>
      )}
      <div className="groupe">
        <Cocher nom={`Compter ${texteCote(cote)}`} oui={!!l.cote} basculer={() => poser({ cote: l.cote ? undefined : cote })} />
        {r.charge && <a className="ligne" href={`#/${racine}/charges/${s.id}/${l.id}`}><span>Un poids par série</span><em>{l.ecarts ? texteCharge(l, kg) : 'Non'}</em><Icone n="droite" /></a>}
      </div>
    </Feuille>
  )
}

/** 20, 22, 24 kg */
const texteCharge = (l: LigneProg, kg: number | null) => (kg === null ? 'À choisir' : `${l.deux ? '2\u00a0×\u00a0' : ''}${Array.from({ length: l.series }, (_, k) => texteNombre(Math.max(0, kg + ecart(l, k)))).join(', ')}\u00a0kg`)

/** Une série après l'autre. La première suit la progression, les autres gardent leur écart avec elle. */
function PoidsParSerie({ prog, cat, seance: s, ligne: l, changer, d, racine }: Contexte & { seance: Seance; ligne: LigneProg }) {
  const e = cat.get(l.exercice)!, r = reglable(l, e), poser = (x: Partial<LigneProg>) => changer(changerLigne(prog, s.id, l.id, x))
  const kg = poidsPropose(l, e, d, Date.now(), cat), n = Array.from({ length: l.series }, (_, k) => k)
  if (!r?.charge) return null
  const regler = (k: number, v: number | null) => {
    if (v === null) return
    // la première change : les autres gardent leur poids, donc leur écart change
    if (k === 0 || kg === null) return poser({ poids: { kg: v, le: Date.now() }, ecarts: n.map((i) => (kg === null || i === 0 ? 0 : arrondi(kg + ecart(l, i) - v))) })
    poser({ ecarts: n.map((i) => (i === k ? arrondi(v - kg) : ecart(l, i))) })
  }
  return (
    <Feuille titre="Poids par série" fermer={`${racine}/options/${s.id}/${l.id}`}>
      <div className="groupe"><Cocher nom="Un poids par série" oui={!!l.ecarts} basculer={() => poser({ ecarts: l.ecarts ? undefined : n.map(() => 0) })} /></div>
      {l.ecarts && (
        <>
          <div className="groupe">{n.map((k) => <Nombre key={k} rang nom={`Série ${k + 1}`} unite="kg" valeur={kg === null ? null : Math.max(0, arrondi(kg + ecart(l, k)))} pas={PAS_KG} max={1000} depart={5} changer={(v) => regler(k, v)} />)}</div>
          <p className="petit-texte">Quand tu progresses, toutes les séries montent ensemble.</p>
        </>
      )}
    </Feuille>
  )
}
const arrondi = (x: number) => Math.round(x * 100) / 100

/** Un seul poids, ou un dans chaque main. */
const Fois = ({ deux, changer }: { deux?: boolean; changer: (x: true | undefined) => void }) => <button type="button" className="fois" aria-pressed={!!deux} aria-label="Un poids dans chaque main" onClick={() => changer(deux ? undefined : true)}>{deux ? 2 : 1}&nbsp;×</button>
/** Le poids de la prochaine séance. Vidé, l'app propose à nouveau le sien. */
export function PoidsPrevu({ e, valeur, changer, deux, changerDeux }: { e: Pick<Exercice, 'maison'>; valeur: number | null; changer: (x: LigneProg['poids']) => void; deux?: boolean; changerDeux?: (x: true | undefined) => void }) {
  return <Nombre rang plus={changerDeux && <Fois deux={deux} changer={changerDeux} />} nom="Poids" unite="kg" valeur={valeur} pas={PAS_KG} max={1000} vide depart={e.maison?.[0]?.[0] === 'barre' ? 20 : 5} changer={(kg) => changer(kg ? { kg, le: Date.now() } : undefined)} />
}

function ToutRegler({ racine, prog, cat, profil, changer }: Contexte) {
  const [r, setR] = useState(REGLAGES[profil.objectif])
  return (
    <Ecran titre="Séries et repos" retour={racine} classe="compact" pied={<button className="principal" onClick={() => { changer(toutRegler(prog, cat, r), 'Réglages appliqués.'); retour(racine) }}>Appliquer à tout</button>}>
      <h2>Gros exercices</h2>
      <Reglages v={r.gros} changer={(x) => setR({ ...r, gros: { ...r.gros, ...x } })} />
      <h2>Petits exercices</h2>
      <Reglages v={r.petit} changer={(x) => setR({ ...r, petit: { ...r.petit, ...x } })} />
    </Ecran>
  )
}
