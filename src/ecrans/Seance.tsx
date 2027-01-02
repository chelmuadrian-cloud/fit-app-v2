import { MinutesEtKm, Nombre, PAS_KG, pasNombre, UNITES } from './Nombre'
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { POIDS_MAX, poidsProgramme, poidsSerie } from '../donnees/charges'
import { catalogue, nomMuscle } from '../donnees/exercices'
import { lookDe, maTenue } from '../atelier'
import { gains, REFUS } from '../donnees/boutique'
import { nouveaux, type ButAtteint } from '../donnees/trophees'
import { proposer } from '../donnees/coach'
import { dernieresFois, reperes, texteDate, texteRepere } from '../donnees/progres'
import { avancerChrono, raccourciActif, validerSerie } from '../donnees/chrono-seance'
import { conseilGene, geneDe, menager } from '../donnees/genes'
import { equivalents, nouvelleLigne, reglagesRemplacement, texteQuantite } from '../donnees/programme'
import {
  aFaire, aFaireIci, ajouterSerie, annoter, apresSerie, automatique, changerRepos, chargeARevoir, choisirPoids, cibleAjout, confirmerCotes, corriger, cotesAConfirmer, derniereFaite, derniereFois, derniereNotee, dureeSeance, estCardio, faireQuandMeme, faitesEnCours, horloge, justeAvant, laisserLeTemps, lancerGuide, mettreEnPause, nombreSeries,
  paliers, pasFinie, passerBaisse, passerExercice, passerRepos, poidsSuivant, repsProposees, PREFERENCES, PREPARATION, preparation, remplacer, repetitions, reprendre, sauterEchauffement, seriesDuTour, terminer, texteCote, texteDuree, texteKilos, texteNombre, texteSeries, totalRepetitions, volume,
  type Correction, type EnCours, type ExerciceFait, type Ressenti, type SeanceFaite,
} from '../donnees/seance'
import { joursPrevus, nomCardio } from '../donnees/semaine'
import { signaler } from '../coche'
import { aller, enArriere, remplacerPar, retour } from '../navigation'
import { BoutonNote, ChoixDifficulte, FeuilleNote } from './Avis'
import { Compteur, defile, Ecran, Fait, Feuille, Icone, Segments } from './Cadre'
import { Dessin } from './Dessin'
import { Marque } from './Genes'
import { texteKg } from '../donnees/hyrox'
import { commenceParLEffort, mouvement, type Etat3D } from '../scene3d'
import { Salle3D } from './Salle3D'
import { Medaille } from './Trophees'
import { bipsChrono, bipsRepetitions, bipsRepos, programmer, reveillerSon, taire } from '../sons'

/** ouvert : la liste des exercices équivalents, la note ou l'historique est par-dessus la séance. */
type Props = { e: EnCours; d: Donnees; ouvert: 'remplacer' | 'note' | 'historique' | null; enregistrer: (x: Ecriture) => Promise<void>; probleme: string }
/** Garde l'écran allumé tant que la séance est affichée. */
export function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif || !navigator.wakeLock) return
    let verrou: WakeLockSentinel | null = null
    let fini = false
    const demander = () => {
      if (document.visibilityState !== 'visible' || fini) return
      navigator.wakeLock.request('screen').then((v) => { if (fini) void v.release(); else verrou = v }, () => {})
    }
    demander()
    document.addEventListener('visibilitychange', demander)
    return () => {
      fini = true
      document.removeEventListener('visibilitychange', demander)
      void verrou?.release()
    }
  }, [actif])
}

/** « Échauffement 1/2 », « Série 2/3 » ; dans un superset, « Tour 2/3 » */
const quelleSerie = (a: ReturnType<typeof aFaireIci>, groupe?: string) => `${a.chauffe ? 'Échauffement' : groupe ? 'Tour' : 'Série'} ${a.k + 1}/${a.n}`
const PART = ['La moitié du poids du jour', 'Les trois quarts du poids du jour', '90\u00a0% du poids du jour']
export function SeanceEnCours({ e, d, ouvert, enregistrer, probleme }: Props) {
  const choix = ouvert === 'remplacer'
  const cat = useMemo(() => catalogue(d.perso), [d.perso])
  const cardio = estCardio(e)
  // tant que le poids de départ se choisit, rien ne part tout seul : il faut toucher « C'est parti »
  const attente = useRef<number | null>(null)
  if (e.phase === 'serie' && e.chrono === null && choisirPoids(e)) attente.current = e.i
  const [t, setT] = useState(Date.now())
  const [sonRelance, setSonRelance] = useState(0)
  const [sur, setSur] = useState(false)
  const [paires, choisirPaires] = useState<number | null>(null)
  /** Dans un superset, la série du tour qu'on corrige. */
  const [vise, setVise] = useState<{ le: number; i: number } | null>(null)
  const enChoix = useRef(false)
  // rien ne démarre pendant qu'on choisit un autre exercice ou qu'on écrit ; lire l'historique n'arrête pas un chrono
  enChoix.current = ouvert !== null && ouvert !== 'historique'
  const dernierTic = useRef<number | null>(null)
  const historique = useRef(d.historique)
  historique.current = d.historique
  const actuel = useRef(e)
  actuel.current = e
  const changeA = useRef(0)
  const ecrivait = useRef(false)

  /** info : la personne a modifié ou ajouté quelque chose, la coche verte le confirme. */
  const changer = useCallback((x: EnCours, info = false) => {
    // « Reprendre » depuis la pause est un geste explicite, pas une réouverture.
    if (actuel.current.pause && !x.pause) dernierTic.current = Date.now()
    if (x.phase !== actuel.current.phase || x.i !== actuel.current.i || x.baisse !== actuel.current.baisse) changeA.current = Date.now()
    actuel.current = x
    setT(Date.now())
    enregistrer({ encours: x }).then(() => info && signaler(), () => {})
  }, [enregistrer])

  useEcranAllume(!e.pause)
  const ouverture = useRef(Date.now())

  // l'heure avance ; à la fin du repos, la série suivante s'affiche seule
  useEffect(() => {
    if (e.pause) return
    const tic = () => {
      const m = Date.now()
      const x = actuel.current
      if (x.pause || enChoix.current || (document.hidden && !estCardio(x))) return
      // Seul le choix de la charge retient le départ, jamais le chargement de la 3D.
      const attendre = x.chrono === null && x.phase === 'serie' && automatique(x) && attente.current === x.i
      const transition = avancerChrono(x, historique.current, m, dernierTic.current, attendre)
      dernierTic.current = m
      if (transition) {
        if (transition.signal === 'finRepos') navigator.vibrate?.(300)
        if (transition.signal === 'finSerie') navigator.vibrate?.([150, 100, 150])
        return changer(transition.suite, transition.signal === 'finSerie')
      }
      // Garder le contrôle toutes les 200 ms. L'écran ne change que si le
      // décompte, la seconde ou la répétition visible change.
      if (x.phase === 'repos' || x.chrono !== null) {
        const origine = x.phase === 'repos' ? x.finRepos : x.chrono!
        const pas = m >= origine && x.phase === 'serie' && x.lignes[x.i].unite === 'rep' ? (x.tempo ?? PREFERENCES.tempo) * 1000 : 1000
        setT(origine + Math.floor((m - origine) / pas) * pas)
      }
    }
    const visibilite = () => {
      if (document.hidden) {
        dernierTic.current = null
        if (!estCardio(actuel.current) && actuel.current.phase === 'serie') taire()
      } else {
        tic()
        setSonRelance((n) => n + 1)
      }
    }
    tic()
    const h = setInterval(tic, 200)
    document.addEventListener('visibilitychange', visibilite)
    return () => {
      document.removeEventListener('visibilitychange', visibilite)
      clearInterval(h)
      taire()
    }
  }, [e.pause, changer])

  const l = e.lignes[e.i]
  const auto = automatique(e), total = totalRepetitions(e), a = aFaireIci(e)
  const tempo = e.tempo ?? PREFERENCES.tempo
  useEffect(() => {
    const m = Date.now()
    if (e.pause || actuel.current !== e || (document.hidden && !cardio && e.phase === 'serie')) taire()
    else if (e.phase === 'repos') programmer(bipsRepos((e.finRepos - m) / 1000))
    else if (e.phase === 'serie' && e.chrono !== null) programmer(auto && l.unite === 'rep' ? bipsRepetitions((e.chrono - m) / 1000, total, tempo, commenceParLEffort(l.exercice)) : bipsChrono((e.chrono - m) / 1000, a.min, a.max))
    else taire()
  }, [e.phase, e.finRepos, e.chrono, e.pause, a.min, a.max, total, l.unite, auto, tempo, sonRelance])

  const comparer = useMemo(() => reperes(d.historique, l, l.faites.length, e.lignes.flatMap((z) => (z.exercice === l.exercice && !!z.deux === !!l.deux && z.cote === l.cote ? z.faites : []))), [d.historique, l, e.lignes])

  const finir = async () => {
    const prevus = d.profil && joursPrevus(d.programme, d.profil, Date.now())
    // un cardio ne compte pour la semaine que si elle n'est faite que de cardio
    const f = terminer(actuel.current, Date.now(), prevus && (!cardio || prevus.cardioSeul) ? prevus.jours : undefined)
    try {
      await enregistrer(f ? { encours: null, seances: [f] } : { encours: null })
      remplacerPar(f ? `seance/fin/${f.id}` : 'programme')
    } catch { /* le message est affiché, la séance reste ouverte */ }
  }

  const raccourci = raccourciActif(e, d.preferences)
  const toucher = (x: MouseEvent) => {
    if ((x.target as Element).closest('button,input,textarea,label,a,.nombre,.juste-avant') || ecrivait.current) return
    agir()
  }
  const agir = () => {
    // un nombre encore ouvert au clavier compte aussi : sur iPhone, toucher un bouton ne ferme pas le champ
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    const m = Date.now(), x = actuel.current
    const suite = validerSerie(x, historique.current, m, dernierTic.current, changeA.current)
    if (suite === x) return
    choisirPaires(cotesAConfirmer(suite)?.paires ?? null)
    // Deux séries peuvent s'enchaîner sans repos sur le même exercice.
    changeA.current = m
    changer(suite, suite.lignes !== x.lignes)
  }
  const cadre = (classe: string, contenu: ReactNode) => (
    <>
    <div className={`seance ${classe}`} onClick={raccourci && classe.includes('effort') ? toucher : undefined} style={raccourci ? undefined : { cursor: 'default' }}
      onPointerDown={() => {
        // fermer le clavier en touchant l'écran ne doit pas valider la série
        ecrivait.current = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement
        void reveillerSon().then((oui) => oui && setSonRelance((n) => n + 1))
      }}>
      {probleme && <p role="alert" className="erreur bandeau">{probleme}</p>}
      {contenu}
    </div>
    {/* hors de la séance : toucher le panneau ne doit pas compter pour une série */}
    {ouvert === 'note' && note && <FeuilleNote nom={e.lignes[note.i].nom} note={e.lignes[note.i].note} fermer="seance" changer={(x) => changer(annoter(actuel.current, x, note.i), true)} />}
    {ouvert === 'historique' && <FeuilleHistorique nom={l.nom} exercice={l.exercice} unite={l.unite} historique={d.historique} record={comparer.record} />}
    </>
  )

  const n = faitesEnCours(e)
  // après une série d'échauffement, il n'y a rien à corriger ni à noter
  const faite = derniereFaite(e), chauffee = e.phase === 'repos' && !!faite?.chauffe
  const derniere = chauffee ? null : derniereNotee(e), tour = derniere ? seriesDuTour(e) : []
  const note = derniere && ((vise?.le === derniere.serie.le && tour.find((x) => x.i === vise.i)) || derniere)
  const corrige = (x: Correction, b = 0) => note && changer(corriger(actuel.current, x, note, b), true)
  // superset : l'exercice qu'on vient de finir se note ici, sans attendre le repos. En Guidé, la suite ne part pas pendant qu'on note.
  const finie = justeAvant(e)
  const noterAvant = finie && (
    <div className="juste-avant groupe" role="group" aria-label="Série finie" onFocus={(x) => { if (x.target instanceof HTMLInputElement) changer(laisserLeTemps(actuel.current, Date.now(), 2.5 * PREPARATION)) }}>
      <Fait />
      {paliers(finie.serie).map((p, b) => {
        const z = e.lignes[finie.i], u = z.unite === 'rep' ? 'fois' : z.unite
        return <Nombre key={`${finie.serie.le}-${b}`} rang nom={b ? `Baisse${p.poids === null ? '' : ` à ${texteKilos(p.poids, z.deux)}`}` : z.nom} unite={u} valeur={p.nombre} pas={pasNombre(z.unite, p.nombre)} max={10_000} changer={(nombre) => {
          if (nombre !== null) changer(laisserLeTemps(corriger(actuel.current, { nombre }, finie, b), Date.now()), true)
        }} />
      })}
    </div>
  )
  // où l'on en est dans le superset
  const groupe = l.groupe ? e.lignes.filter((z) => z.groupe === l.groupe) : []
  const ou = groupe.length > 1 ? `Superset ${groupe.indexOf(l) + 1}/${groupe.length} · ${quelleSerie(a, l.groupe)}` : quelleSerie(a)
  // sans repos après, on annonce la suite : il n'y aura pas d'autre écran pour la lire
  const suite = e.phase === 'serie' ? apresSerie(e) : null
  const ensuite = !a.chauffe && suite && suite.repos === 0 && suite.i !== e.i ? e.lignes[suite.i] : undefined
  const suivant = ensuite && aFaire(ensuite)
  const texteEnsuite = ensuite && suivant && <p className="avant">Ensuite : <b>{ensuite.nom}, {ensuite.unite === 'rep' ? `${repsProposees(e, ensuite)} fois` : texteQuantite(suivant.min, suivant.max, ensuite.unite)}</b></p>
  const cote = l.cote ? ` ${texteCote(l.cote)}` : ''
  const mouvementActuel = cat.get(l.exercice)
  const gene = mouvementActuel && d.genes.length ? geneDe(mouvementActuel, d.genes) : null
  const conseil = chargeARevoir(e) ? 'Poids calculé hors limite. Indique la charge réelle.'
    : gene ? conseilGene(gene)
    : a.chauffe ? `${PART[a.k]}. Ne compte pas.`
    : !l.faites.length && l.unite !== 's' && l.conseil && (!l.conseil.proposition || l.conseil.depart) && (l.conseil.poids === null || l.conseil.poids === e.poids) ? l.conseil.texte : undefined
  // drop set : le nouveau poids tout de suite, et de quoi s'en passer
  const baisse = e.baisse && l.drop ? { titre: e.poids === null ? 'Baisse le poids' : `Baisse à ${texteKilos(e.poids, l.deux)}`, ou: `${l.nom}${l.drop.baisses > 1 ? ` · baisse ${e.baisse}/${l.drop.baisses}` : ''}` } : null
  const sansElle = baisse && <button className="texte-lien" onClick={() => changer(passerBaisse(actuel.current, d.historique, Date.now()))}>Passer la baisse</button>
  const sauter = a.chauffe && e.phase === 'serie' && <button className="texte-lien" onClick={() => changer(sauterEchauffement(actuel.current, d.historique))}>Passer l’échauffement</button>
  if (choix && e.phase !== 'bilan') {
    const x = cat.get(l.exercice)
    const liste = x && d.profil ? menager(equivalents(x, cat, d.profil).filter((y) => !e.lignes.some((z) => z.exercice === y.id && !z.passe)), d.genes) : []
    return (
      <Ecran fixe titre="Remplacer" retour="seance">
        <p className="petit-texte">Pour aujourd’hui seulement.</p>
        <ul className={`liste ${defile(liste.length)}`}>
          {liste.map((y) => (
            <li key={y.id}>
              <button className="ligne" onClick={() => {
                const m = Date.now(), z = reglagesRemplacement(l, x!, y, nouvelleLigne(y, d.profil!), l.faites.length)
                changer(remplacer({ ...reprendre(e, m), chrono: null }, z, y, d.historique, proposer(z, y, d, m, cat)))
                retour('seance')
              }}><Dessin id={y.id} /><span className="deux-lignes"><b>{y.nom}</b><small>{y.muscles.map((m) => nomMuscle(m, y.precis)).join(', ') || 'Cardio'}</small><Marque t={geneDe(y, d.genes)} /></span></button>
            </li>
          ))}
        </ul>
        {liste.length === 0 && <p>Aucun exercice équivalent avec ton matériel.</p>}
      </Ecran>
    )
  }
  const ajout = cibleAjout(e).length > 1 ? '1 tour' : '1 série'
  if (e.pause) {
    const outils = !cardio && e.phase !== 'bilan'
    const cotes = cotesAConfirmer(e)
    if (cotes && paires !== null) return cadre('calme en-pause', (
      <>
        <div className="milieu">
          <h1>{l.nom}</h1>
          <p className="serie">{cotes.total} répétition{cotes.total > 1 && 's'} au total</p>
          <p>Combien as-tu fait de chaque côté ? Seules les paires complètes comptent.</p>
        </div>
        <div className="groupe"><Compteur nom={`Répétitions ${texteCote(cotes.cote)}`} valeur={paires} texte={String(paires)} min={0} max={100} pas={1} changer={choisirPaires} /></div>
        <button className="principal" onClick={() => {
          choisirPaires(null)
          changer(confirmerCotes(e, d.historique, Date.now(), paires), paires > 0)
        }}>{paires ? `Valider ${paires} ${texteCote(cotes.cote)}` : 'Refaire la série'}</button>
        <button className="secondaire" onClick={() => { choisirPaires(null); changer(reprendre(e, Date.now())) }}>Continuer la série</button>
      </>
    ))
    return cadre('calme en-pause', (
      <>
        <div className="milieu"><h1>Pause</h1><p className="serie">{e.nom}</p>
          {outils && e.phase === 'repos' && faite && faite.i !== e.i && <p>Dernière série · <b>{e.lignes[faite.i].nom}</b></p>}
          {outils && <p>{e.phase === 'repos' ? 'À suivre' : 'En cours'} · <b>{l.nom}</b></p>}
        </div>
        {outils && (
          <div className="outils">
            {e.phase === 'serie' && !e.baisse && <button onClick={() => aller('seance/remplacer')}><Icone n="echange" />Remplacer</button>}
            {e.phase === 'repos' && <button onClick={() => changer(pasFinie({ ...e, pause: null }))}><Icone n="refaire" />Refaire la série</button>}
            <button onClick={() => changer(passerExercice({ ...e, pause: null }, d.historique, Date.now()))}><Icone n="suivant" />Passer cet exercice</button>
            <button onClick={() => changer(ajouterSerie(reprendre(e, Date.now()), d.historique))}><Icone n="plus" />{ajout}</button>
          </div>
        )}
        <button className="principal" onClick={() => { setSur(false); changer(reprendre(e, Date.now())) }}><Icone n="jouer" />Reprendre</button>
        {cotes && <button className="secondaire" onClick={() => choisirPaires(cotes.paires)}>Vérifier les répétitions et finir la série</button>}
        <div className="deux">
          <button className="secondaire" onClick={() => enArriere('programme')}>Plus tard</button>
          {n > 0 && <button className="secondaire" onClick={finir}>Terminer</button>}
        </div>
        {!sur ? <button className="texte-danger" onClick={() => setSur(true)}>Supprimer la séance</button> : (
          <div className="deux">
            <button className="secondaire" onClick={() => setSur(false)}>Garder</button>
            <button className="principal rouge" onClick={() => { enregistrer({ encours: null }).then(() => enArriere('programme'), () => {}) }}>Supprimer</button>
          </div>
        )}
      </>
    ))
  }

  const haut = (
    <header>
      <button className="bouton-pause" onClick={() => changer(mettreEnPause(e, Date.now()))}><Icone n="pause" />Pause</button>
      {cardio ? <b>Cardio</b> : <span className="etapes" role="img" aria-label={`Exercice ${e.i + 1} sur ${e.lignes.length}`}>{e.lignes.map((z, i) => <i key={z.id} className={e.phase === 'bilan' || (i !== e.i && (z.passe || z.faites.length >= z.series)) ? 'fini' : i === e.i ? 'ici' : ''} />)}</span>}
      <span className="compte">{cardio ? '' : `${Math.min(e.i + 1, e.lignes.length)}/${e.lignes.length}`}</span>
    </header>
  )

  // la série qu'on vient de faire : on corrige, on donne un avis si on veut. La coche verte dit que c'est gardé.
  const vue = chauffee ? faite : note
  const titre = vue && <p className="notee"><b>{cardio ? nomCardio(e.lignes[vue.i].nom) : chauffee ? `Échauffement ${vue.k + 1}/${faite!.n}` : `${tour.length > 1 ? 'Tour' : 'Série'} ${vue.k + 1}`}<Fait /></b>{!cardio && e.mode !== 'guide' && <small>{e.lignes[vue.i].nom}</small>}</p>
  const choixTour = note && tour.length > 1 && <div className="noms"><Segments nom="Exercice du superset" valeur={String(note.i)} choix={tour.map((x) => [String(x.i), e.lignes[x.i].nom] as const)} choisir={(i) => setVise({ le: derniere!.serie.le, i: Number(i) })} /></div>
  const avis = note && <div className="mon-avis"><ChoixDifficulte coach={note.k + 1 === e.lignes[note.i].series && e.lignes[note.i].unite === 'rep' && !e.lignes[note.i].kg} n={note.serie.difficulte} changer={(difficulte) => corrige({ difficulte })} /><BoutonNote note={e.lignes[note.i].note} onClick={() => aller('seance/note')} /></div>
  // un drop set : les répétitions de chaque palier, l'une sous l'autre
  const paliersNotes = note?.serie.baisses && <div className="groupe paliers">{paliers(note.serie).map((p, b) => <Nombre key={b} rang nom={p.poids === null ? (b ? `Baisse ${b}` : 'Série') : texteKilos(p.poids, e.lignes[note.i].deux)} unite="fois" valeur={p.nombre} pas={1} max={1000} changer={(x) => x !== null && corrige({ nombre: x }, b)} />)}</div>
  const parCote = note && e.lignes[note.i].cote ? ` ${texteCote(e.lignes[note.i].cote!)}` : ''
  const correction = chauffee ? <section className="carte correction">{titre}</section> : note && (() => {
    const z = e.lignes[note.i]
    return (
      <section className="carte correction">
        {choixTour}
        {titre}
        {cardio ? <MinutesEtKm secondes={note.serie.nombre} metres={note.serie.distance} changer={(x) => corrige(x)} /> : paliersNotes ?? (
          <>
            {z.charge && <Nombre nom="Poids noté" unite="kg" deux={z.deux} valeur={note.serie.poids} pas={PAS_KG} max={POIDS_MAX} vide changer={(poids) => corrige({ poids })} />}
            <Nombre nom="Nombre noté" unite={UNITES[z.unite] + parCote} valeur={note.serie.nombre} pas={pasNombre(z.unite, note.serie.nombre)} max={10_000} changer={(n) => n !== null && corrige({ nombre: n })} />
          </>
        )}
        {avis}
      </section>
    )
  })()

  // les trois gestes du repos ensemble : rien d'autre n'est à valider, la série est déjà notée et la suite part toute seule
  const temps = (
    <div className="temps-repos" role="group" aria-label="Repos">
      <button onClick={() => changer(changerRepos(e, -15, Date.now()))}>−15 s</button>
      <button onClick={() => changer(passerRepos(e, Date.now()))}>Passer le repos</button>
      <button onClick={() => changer(changerRepos(e, 15, Date.now()))}>+15 s</button>
    </div>
  )

  if (e.mode === 'guide' && e.phase !== 'bilan' && (e.phase === 'repos' || auto || l.unite === 'm')) {
    // une distance : pas de bips ni de décompte, la personne dit quand elle arrive
    const distance = e.phase === 'serie' && l.unite === 'm'
    const prep = !distance && e.phase === 'serie' && (e.chrono === null || t < e.chrono)
    const attend = !distance && e.phase === 'serie' && e.chrono === null && attente.current === e.i
    const dernier = faite ? e.lignes[faite.i] : l, fait = note ? e.lignes[note.i] : dernier
    // pendant le repos, il finit l'exercice fait puis montre le suivant
    const look = lookDe(maTenue(d), d.profil?.personnage ?? 'homme')
    const montre = [e.phase === 'repos' ? mouvement(dernier.exercice) : null, mouvement(l.exercice)]
    const finPrecedente = faite && paliers(faite.serie).at(-1)?.le
    const lire = (): Etat3D => {
      const x = actuel.current, m = Date.now()
      const depuis = finPrecedente ?? m
      const commun = { id: montre[0] ?? montre[1]!, perso: d.profil?.personnage === 'femme' ? 'f' as const : 'h' as const, tempo, look }
      if (x.phase === 'repos') return { ...commun, phase: 'repos', suivant: montre[1], t: montre[0] ? (m - depuis) / 1000 : 99, reste: (x.finRepos - m) / 1000 }
      if (distance) return { ...commun, phase: 'serie', t: (m - ouverture.current) / 1000, reste: 0 }
      const dans = x.chrono === null ? 99 : (x.chrono - m) / 1000
      return dans > 0 ? { ...commun, phase: 'prep', t: 0, reste: dans } : { ...commun, phase: 'serie', t: -dans, reste: 0 }
    }
    const reste = Math.max(0, Math.ceil(((e.phase === 'repos' ? e.finRepos : e.chrono ?? t + preparation(e)) - t) / 1000))
    // on compte ce qui est fait : 0 pendant la première répétition
    const rep = repetitions(e, t)
    const objectif = `${texteQuantite(a.min, a.max, l.unite)}${l.unite === 'rep' ? ` répétitions${cote}` : ''}`
    const chiffre = attend || distance ? (a.min === a.max ? String(a.min) : `${a.min} à ${a.max}`) : e.phase === 'repos' ? horloge(reste) : prep ? String(reste) : l.unite === 's' ? horloge(Math.floor((t - e.chrono!) / 1000)) : String(rep)
    const dessous = attend || distance ? UNITES[l.unite] + cote : e.phase === 'repos' ? `${l.nom}, ${quelleSerie(a, l.groupe).toLowerCase()}` : prep ? `${objectif}${e.poids !== null && !baisse ? ` à ${texteKilos(e.poids, l.deux)}` : ''}` : l.unite === 's' ? `objectif ${objectif}` : cote ? `sur ${total}, ${a.max}${cote}` : `sur ${total}`
    const poids = l.charge && <Nombre nom={e.phase === 'repos' ? 'Poids suivant' : 'Poids'} unite={e.phase === 'repos' ? 'kg ensuite' : 'kg'} deux={l.deux} valeur={e.poids} pas={PAS_KG} max={POIDS_MAX} vide changer={(x) => changer(poidsSuivant(actuel.current, x), e.phase === 'repos')} />
    return cadre(`guide ${e.phase === 'repos' ? 'calme' : prep ? 'prepare' : 'effort'}`, (
      <>
        <div className="tableau">
          {haut}
          <h1>{e.phase === 'repos' ? 'Repos' : baisse ? baisse.titre : cardio ? nomCardio(l.nom) : a.chauffe ? `Échauffement ${a.k + 1}/${a.n}` : l.nom}</h1>
          <p className="geant" role="timer">{chiffre}</p>
          <p className="serie">{dessous}</p>
          {baisse && <p className="serie">{baisse.ou}</p>}
          {e.phase !== 'repos' && !baisse && groupe.length > 1 && <p className="serie">{ou}{ensuite && <> · ensuite <b>{ensuite.nom}</b></>}</p>}
        </div>
        {montre[0] ?? montre[1]
          ? <Salle3D lire={lire} nom={l.nom} attente={<div className="dessin-seul"><Dessin id={l.exercice} taille="grand" /></div>}
              couleurs={d.preferences.couleurs} basculer={() => { enregistrer({ preferences: { ...d.preferences, couleurs: !d.preferences.couleurs } }).catch(() => {}) }} />
          : <div className="consigne"><p>{cat.get(l.exercice)?.consigne}</p></div>}
        {conseil && (attend || prep || e.phase === 'repos') && <p className="conseil">{conseil}</p>}
        <div className="commandes">
          {attend && <>{poids}<button className="principal" onClick={() => { attente.current = null; changer(lancerGuide(actuel.current, Date.now(), PREPARATION)) }}>C’est parti</button></>}
          {distance && poids}
          {(prep || distance) && noterAvant}
          {prep && sauter}
          {prep && baisse && <>{poids}{sansElle}</>}
          {e.phase === 'serie' && !prep && <button className="invite" onClick={agir}>{distance ? 'Distance finie' : 'Arrêter'}</button>}
          {e.phase === 'repos' && (
            <>
              {choixTour}
              {titre}
              {paliersNotes || note && <Nombre nom="Nombre noté" unite={fait.unite === 'm' ? 'mètres faits' : `${UNITES[fait.unite]} faites${parCote}`} valeur={note.serie.nombre} pas={pasNombre(fait.unite, note.serie.nombre)} max={10_000} changer={(n) => n !== null && corrige({ nombre: n })} />}
              {paliersNotes && choixTour ? null : choixTour && note ? fait.charge && <Nombre nom="Poids noté" unite="kg" deux={fait.deux} valeur={note.serie.poids} pas={PAS_KG} max={POIDS_MAX} vide changer={(x) => corrige({ poids: x })} /> : poids}
              {avis}
              {temps}
            </>
          )}
        </div>
      </>
    ))
  }

  if (e.phase === 'repos') {
    const reste = Math.max(0, Math.ceil((e.finRepos - t) / 1000))
    return cadre('calme repos', (
      <>
        {haut}
        <div className="milieu">
          <h1>Repos</h1>
          <p className="geant" role="timer">{horloge(reste)}</p>
        </div>
        {correction}
        <div className="apres"><Dessin id={l.exercice} /><p><small>À la fin du repos</small><b>{l.nom}</b><small>{quelleSerie(a, l.groupe)} · {l.unite === 'rep' ? e.nombre : texteQuantite(a.min, a.max, l.unite)}{cote}{e.poids !== null && ` · ${texteKilos(e.poids, l.deux)}`}</small></p></div>
        {temps}
      </>
    ))
  }

  if (e.phase === 'bilan') {
    const passes = e.lignes.map((z, i) => ({ z, i })).filter(({ z }) => z.passe && z.faites.length < z.series)
    return cadre('calme', (
      <>
        {haut}
        <div className="milieu">
          <h1>{!note ? 'Rien n’est noté' : cardio ? 'Bien joué' : e.lignes.some((x) => x.passe) ? 'Bilan' : 'Tout est fait'}</h1>
          <p className="serie">{e.nom}</p>
        </div>
        {correction}
        {passes.length > 0 && (
          <ul className="liste exercices-passes" aria-label="Exercices passés">
            {passes.map(({ z, i }) => <li key={z.id}><button className="ligne" onClick={() => changer(faireQuandMeme(e, i, d.historique))}><Dessin id={z.exercice} /><span className="deux-lignes"><b>{z.nom}</b><small>Passé</small></span><em>Faire</em></button></li>)}
          </ul>
        )}
        {note && !cardio && <button className="secondaire" onClick={() => changer(ajouterSerie(e, d.historique))}><Icone n="plus" />{ajout}</button>}
        <button className="principal" onClick={finir}>{note ? 'Terminer' : 'Fermer'}</button>
      </>
    ))
  }

  const avant = derniereFois(l.exercice, d.historique, l.place)
  const chrono = l.unite === 's' && e.chrono !== null ? Math.floor((t - e.chrono) / 1000) : null
  const invite = l.unite === 'm' ? 'Distance finie' : l.unite !== 's' ? 'Série finie' : e.chrono === null ? 'Démarrer' : chrono! < 0 ? 'En place…' : 'Arrêter'
  const vraie = !a.chauffe && !baisse
  // les répétitions se notent avant de toucher « Série finie ». L'échauffement ne se note pas.
  const aNoter = l.unite === 'rep' && !a.chauffe
  // l'objectif du programme reste visible dès que la valeur proposée ou choisie s'en écarte
  const prevu = vraie ? poidsSerie(l, a.k, poidsProgramme(l, l.charge)) : null
  const noterReps = (nombre: number | null) => { if (nombre !== null) changer({ ...actuel.current, nombre }) }
  return cadre('effort', (
    <>
      {haut}
      {noterAvant}
      <div className="milieu">
        <Dessin id={l.exercice} taille="grand" />
        {baisse && <p className="serie">{baisse.ou}</p>}
        <h1>{!baisse ? l.nom : e.poids === null ? baisse.titre : 'Baisse à'}</h1>
        {!baisse && (a.chauffe || l.series > 1 || groupe.length > 1) && <p className="serie">{ou}</p>}
        {baisse && e.poids !== null ? <p className="geant kilos">{l.deux ? '2\u00a0×\u00a0' : ''}{texteNombre(e.poids)}<small>{'\u00a0'}kg</small></p> : chrono !== null
          ? <p className="geant" role="timer">{chrono < 0 ? -chrono : horloge(chrono)}</p>
          : aNoter ? <Nombre geant nom="Répétitions" unite="" valeur={e.nombre} pas={1} max={1000} changer={noterReps} />
          : <p className="geant">{a.min === a.max ? a.min : `${a.min} à ${a.max}`}</p>}
        {!(baisse && e.poids !== null) && <p className="serie">{chrono !== null && chrono >= 0 ? `objectif ${texteQuantite(a.min, a.max, 's')}` : UNITES[l.unite] + cote}{baisse ? ', sans repos' : aNoter && e.nombre !== a.min && ` · prévu ${a.min}`}</p>}
      </div>
      {baisse && e.poids !== null && <Nombre nom="Répétitions" unite={`répétitions${cote}, sans repos`} valeur={e.nombre} pas={1} max={1000} changer={noterReps} />}
      {l.charge && <Nombre nom="Poids" unite={prevu !== null && prevu !== e.poids ? `kg · prévu ${texteNombre(prevu)}` : 'kg'} deux={l.deux} valeur={e.poids} pas={PAS_KG} max={POIDS_MAX} vide changer={(poids) => changer({ ...actuel.current, poids })} />}
      {baisse && <p className="avant">20{'\u00a0'}% de moins, au demi-kilo.</p>}
      {vraie && (comparer.derniere || comparer.record) && (
        <button className="reperes" onClick={() => aller('seance/historique')}>
          {comparer.derniere && <span><small>Dernière fois{!cardio && `, ${l.groupe ? 'tour' : 'série'}\u00a0${comparer.derniere.n}`}</small><b>{texteRepere(comparer.derniere, l.unite)}</b></span>}
          <Icone n="info" />
          {comparer.record && <span><small>Record</small><b>{texteRepere(comparer.record, l.unite)}</b></span>}
        </button>
      )}
      {conseil && <p className="conseil">{conseil}</p>}
      {vraie && l.faites.length > 0 && <p className="avant">Aujourd’hui <b>{texteSeries(l.faites, l.unite, l.deux)}</b></p>}
      {texteEnsuite || (vraie && !avant && !l.faites.length && (l.kg
        ? <p className="avant">Charge officielle : {texteKg(l.exercice, l.kg)}. Commence plus léger si besoin.</p>
        : l.charge && e.poids === null && <p className="avant">Choisis un poids facile à maîtriser.</p>))}
      {sauter}
      {sansElle}
      <button className="principal" onClick={agir}>{baisse ? 'Baisse finie' : invite}</button>
    </>
  ))
}

const FOIS = 10
/** Ce qu'on a fait avant, sans quitter la séance. Tout se corrige dans Progrès. */
function FeuilleHistorique({ nom, exercice, unite, historique, record }: { nom: string; exercice: string; unite: ExerciceFait['unite']; historique: SeanceFaite[]; record: ReturnType<typeof reperes>['record'] }) {
  const fois = dernieresFois(historique, exercice)
  const duRecord = record && fois.find((x) => x.fait.some((z) => z.series.includes(record.serie)))
  return (
    <Feuille titre={nom} fermer="seance">
      {record && <ul className="liste"><li><span className="ligne"><span className="deux-lignes"><b>Record</b><small>{duRecord ? texteDate(duRecord.le) : 'Aujourd’hui'}</small></span><em>{texteRepere(record, unite)}</em></span></li></ul>}
      {fois.length > 0 && <>
        <h3>Dernières séances</h3>
        <ul className="liste fois-precedentes">{fois.slice(0, FOIS).map((x) => <li key={x.id}><span className="ligne"><span className="deux-lignes"><small>{texteDate(x.le)}</small>{x.fait.map((z, i) => <b key={i}>{texteSeries(z.series, z.unite, z.deux)}{z.cote && ` ${texteCote(z.cote)}`}</b>)}</span></span></li>)}</ul>
      </>}
    </Feuille>
  )
}

const RESSENTIS: Record<Ressenti, string> = { facile: 'Facile', juste: 'Juste', dur: 'Dur' }

export function Ressentis({ f, changer }: { f: SeanceFaite; changer: (f: SeanceFaite) => void }) {
  return <Segments nom="C’était comment ?" valeur={f.ressenti ?? ('' as Ressenti)} choix={(Object.keys(RESSENTIS) as Ressenti[]).map((r) => [r, RESSENTIS[r]] as const)} choisir={(ressenti) => changer({ ...f, ressenti })} />
}

/** La fin : les points d'abord, une question, trois chiffres. Le détail est dans Progrès. */
export function FinSeance({ f, historique, buts, enregistrer }: { f: SeanceFaite; historique: SeanceFaite[]; buts: ButAtteint[]; enregistrer: (x: Ecriture) => Promise<void> }) {
  const v = volume(f)
  const g = gains(historique).get(f.id)!
  const gagnes = nouveaux(f, historique, buts)
  return (
    <Ecran titre={f.nom} classe="fin" pied={<button className="principal" onClick={() => remplacerPar('salle')}>Fermer</button>}>
      <div className="bravo"><span><Icone n="fait" /></span><b>{g.total ? `+${g.total} points` : 'Séance gardée'}</b>{g.refus && <small>{REFUS[g.refus]}</small>}{g.records > 0 && <small>Nouveau record</small>}{g.semaine > 0 && <small>Semaine tenue</small>}</div>
      {gagnes.length > 0 && <ul className="mur">{gagnes.map((t) => <li key={t.id} className="gagne"><Medaille t={t} /><b>{t.nom}</b></li>)}</ul>}
      <div className="chiffres">
        <span><b>{texteDuree(dureeSeance(f))}</b>durée</span>
        {!estCardio(f) && <span><b>{nombreSeries(f)}</b>séries</span>}
        {v > 0 && <span><b>{Math.round(v).toLocaleString('fr-CH')}</b>kg × rép.</span>}
      </div>
      <h2>C’était comment ?</h2>
      <Ressentis f={f} changer={(x) => { enregistrer({ seances: [x] }).catch(() => {}) }} />
    </Ecran>
  )
}
