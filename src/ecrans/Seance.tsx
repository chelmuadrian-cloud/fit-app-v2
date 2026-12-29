import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { catalogue, nomMuscle, type Exercice } from '../donnees/exercices'
import { lookDe, maTenue } from '../atelier'
import { gains, REFUS } from '../donnees/boutique'
import { nouveaux, type ButAtteint } from '../donnees/trophees'
import { proposer } from '../donnees/coach'
import { geneDe, menager } from '../donnees/genes'
import { equivalents, nouvelleLigne, texteQuantite } from '../donnees/programme'
import {
  aFaireIci, ajouterSerie, annoter, apresSerie, automatique, changerRepos, corriger, derniereFaite, derniereFois, derniereNotee, dureeSeance, estCardio, faireQuandMeme, faitesEnCours, finPrevue, horloge, interrompre, justeAvant, laisserLeTemps, lancerChrono, lancerGuide, mettreEnPause, nombreSeries,
  paliers, pasFinie, passerBaisse, passerExercice, passerRepos, poidsSuivant, PREPARATION, preparation, remplacer, repetitions, reposFini, reprendre, sauterEchauffement, seriefinie, seriesDuTour, terminer, texteCote, texteDuree, texteKilos, texteNombre, texteSeries, totalRepetitions, volume,
  type Correction, type EnCours, type Ressenti, type SeanceFaite,
} from '../donnees/seance'
import { joursPrevus, nomCardio } from '../donnees/semaine'
import { signaler } from '../coche'
import { aller, enArriere, remplacerPar, retour } from '../navigation'
import { BoutonNote, ChoixDifficulte, FeuilleNote } from './Avis'
import { defile, Ecran, Fait, Icone, Segments } from './Cadre'
import { Dessin } from './Dessin'
import { Marque } from './Genes'
import { texteKg } from '../donnees/hyrox'
import { commenceParLEffort, mouvement, type Etat3D } from '../scene3d'
import { Salle3D } from './Salle3D'
import { Medaille } from './Trophees'
import { bipsChrono, bipsRepetitions, bipsRepos, programmer, reveillerSon, taire } from '../sons'

/** ouvert : la liste des exercices équivalents, ou la note, est par-dessus la séance. */
type Props = { e: EnCours; d: Donnees; ouvert: 'remplacer' | 'note' | null; enregistrer: (x: Ecriture) => Promise<void>; probleme: string }
/** De combien − et + changent un poids. */
export const PAS_KG = 0.5
export const UNITES = { rep: 'répétitions', s: 'secondes', m: 'mètres' }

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

/**
 * Un nombre qu'on change avec − et +, ou qu'on écrit en le touchant.
 * rang : sur une ligne, comme les autres réglages. depart : ce que donne le premier + quand il n'y a rien. plus : à côté du nom.
 * court : ce qui se lit à la place du nom, quand la place manque.
 * Un poids avance par demi-kilo ; en gardant le doigt dessus, de kilo en kilo. deux : c'est celui d'un haltère, et il y en a deux.
 */
export function Nombre({ nom, unite, valeur, pas, min = 0, max, vide, rang, court, depart, deux, plus, changer }: { deux?: boolean; plus?: ReactNode; nom: string; court?: string; unite: string; valeur: number | null; pas: number; min?: number; max: number; vide?: boolean; rang?: boolean; depart?: number; changer: (n: number | null) => void }) {
  const [texte, setTexte] = useState<string | null>(null)
  const bas = min || (vide ? 0 : 1)
  const poser = (x: number) => changer(Math.round(Math.max(bas, Math.min(max, x)) * 100) / 100)
  // de pas en pas, 22,25 passe à 22,5 puis 23 : on retombe sur des nombres ronds
  const pousse = (v: number, sens: 1 | -1, p: number) => Math.max(bas, Math.min(max, p <= 1 ? (sens > 0 ? Math.floor(v / p + 1e-9) + 1 : Math.ceil(v / p - 1e-9) - 1) * p : v + sens * p))
  const bouger = (sens: 1 | -1) => poser(valeur === null && depart ? depart : pousse(valeur ?? 0, sens, pas))
  const dernier = useRef(poser)
  dernier.current = poser
  const tenu = useRef<{ t?: ReturnType<typeof setTimeout>; parti: boolean }>({ parti: false })
  const lacher = () => clearTimeout(tenu.current.t)
  useEffect(() => lacher, [])
  const tenir = (sens: 1 | -1) => {
    lacher()
    tenu.current.parti = false
    if (pas !== PAS_KG || !unite.startsWith('kg')) return
    let v = valeur ?? depart ?? 0
    const avance = () => {
      tenu.current.parti = true
      const n = pousse(v, sens, 1)
      if (n === v) return
      v = n
      dernier.current(v)
      tenu.current.t = setTimeout(avance, 110)
    }
    tenu.current.t = setTimeout(avance, 450)
  }
  const bouton = (sens: 1 | -1) => ({
    // le doigt est resté dessus : le poids a déjà avancé
    onClick: () => { if (!tenu.current.parti) bouger(sens); tenu.current.parti = false },
    onPointerDown: () => tenir(sens), onPointerUp: lacher, onPointerCancel: lacher, onPointerLeave: lacher,
    onContextMenu: (x: MouseEvent) => x.preventDefault(),
  })
  const valider = () => {
    if (texte === null) return
    const n = Number(texte.trim().replace(',', '.'))
    if (texte.trim() === '' ? vide : false) changer(null)
    // hors des bornes, c'est une faute de frappe : on garde la valeur d'avant
    else if (texte.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) poser(n)
    setTexte(null)
  }
  return (
    <div className={rang ? 'compteur' : 'nombre'} role="group" aria-label={nom}>
      {rang && <span className={plus ? 'avec-plus' : ''}>{court ?? nom}{plus}</span>}
      <button aria-label={`${nom} : moins`} disabled={(valeur ?? 0) <= bas} {...bouton(-1)}>−</button>
      <label>
        <input inputMode="decimal" enterKeyHint="done" autoComplete="off" aria-label={nom} placeholder="—"
          value={texte ?? (valeur === null ? '' : `${deux && !rang ? '2\u00a0×\u00a0' : ''}${texteNombre(valeur)}${rang ? `\u00a0${unite}` : ''}`)}
          onFocus={(x) => { setTexte(valeur === null ? '' : texteNombre(valeur)); const c = x.currentTarget; requestAnimationFrame(() => c.select()) }}
          onChange={(x) => setTexte(x.target.value)} onBlur={valider} onKeyDown={(x) => x.key === 'Enter' && x.currentTarget.blur()} />
        {!rang && <span>{unite}</span>}
      </label>
      <button aria-label={`${nom} : plus`} disabled={(valeur ?? 0) >= max} {...bouton(1)}>+</button>
    </div>
  )
}

/** La durée en minutes et la distance en kilomètres, pour un cardio. */
export function MinutesEtKm({ secondes, metres, changer }: { secondes: number; metres?: number; changer: (x: { nombre: number } | { distance: number | undefined }) => void }) {
  return (
    <>
      <Nombre nom="Durée" unite="minutes" valeur={Math.round(secondes / 6) / 10} pas={1} max={300} changer={(n) => n !== null && changer({ nombre: Math.max(1, Math.round(n * 60)) })} />
      <Nombre nom="Distance" unite="km" valeur={metres ? metres / 1000 : null} pas={0.5} max={500} vide changer={(n) => changer({ distance: n ? Math.max(1, Math.round(n * 1000)) : undefined })} />
    </>
  )
}

/** Pas encore de poids, ou seulement une estimation : la personne confirme avant que ça parte. L'échauffement compte comme une première confirmation. */
const choisirPoids = (x: EnCours) => {
  const l = x.lignes[x.i]
  return l.charge && l.faites.length === 0 && (x.poids === null || (!!l.conseil?.depart && !l.chauffe?.faites.length))
}
/** « Échauffement 1/2 », « Série 2/3 » ; dans un superset, « Tour 2/3 » */
const quelleSerie = (a: ReturnType<typeof aFaireIci>, groupe?: string) => `${a.chauffe ? 'Échauffement' : groupe ? 'Tour' : 'Série'} ${a.k + 1}/${a.n}`
const PART = ['La moitié du poids du jour', 'Les trois quarts du poids du jour', '90\u00a0% du poids du jour']
export const pasNombre = (u: Exercice['unite'], n: number) => (u === 'rep' ? 1 : u === 's' ? 5 : n >= 200 ? 50 : 5)

export function SeanceEnCours({ e, d, ouvert, enregistrer, probleme }: Props) {
  const choix = ouvert === 'remplacer'
  const cat = catalogue(d.perso)
  const cardio = estCardio(e)
  // tant que le poids de départ se choisit, rien ne part tout seul : il faut toucher « C'est parti »
  const attente = useRef<number | null>(null)
  if (e.phase === 'serie' && e.chrono === null && choisirPoids(e)) attente.current = e.i
  const [t, setT] = useState(Date.now())
  const [sonRelance, setSonRelance] = useState(0)
  const [sur, setSur] = useState(false)
  /** Dans un superset, la série du tour qu'on corrige. */
  const [vise, setVise] = useState<{ le: number; i: number } | null>(null)
  const enChoix = useRef(false)
  // rien ne démarre pendant qu'on choisit un autre exercice ou qu'on écrit
  enChoix.current = ouvert !== null
  const dernierTic = useRef(Date.now())
  const arrivee = useRef(Date.now())
  const sallePrete = useRef(false)
  const historique = useRef(d.historique)
  historique.current = d.historique
  const actuel = useRef(e)
  actuel.current = e
  const changeA = useRef(0)
  const ecrivait = useRef(false)

  /** info : la personne a modifié ou ajouté quelque chose, la coche verte le confirme. */
  const changer = useCallback((x: EnCours, info = false) => {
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
      setT(m)
      const trou = m - dernierTic.current
      dernierTic.current = m
      if (x.pause || enChoix.current) return
      if (x.phase === 'repos' && m >= x.finRepos) {
        navigator.vibrate?.(300)
        return changer(reposFini(x, m))
      }
      if (x.phase !== 'serie' || !automatique(x)) return
      const z = x.lignes[x.i]
      const fin = finPrevue(x)
      // l'app a été quittée pendant une série guidée : elle ne compte pas toute seule
      // pendant la préparation, on la reprend simplement au début
      // un cardio de 20 minutes continue quand le téléphone est en veille : c'est la machine qui commande
      if (x.chrono !== null && trou > 4000 && !estCardio(x)) return changer(m - trou < x.chrono ? lancerGuide(x, m) : interrompre(x, m))
      // tout s'enchaîne, sauf la toute première fois : il faut d'abord choisir un poids
      if (x.chrono === null) {
        const salleEnCours = mouvement(z.exercice) && !sallePrete.current && m - arrivee.current < 20_000
        return choisirPoids(x) || attente.current === x.i || salleEnCours ? undefined : changer(lancerGuide(x, m))
      }
      if (fin !== null && m >= fin) {
        navigator.vibrate?.([150, 100, 150])
        changer(seriefinie(x, historique.current, fin), true)
      }
    }
    tic()
    const h = setInterval(tic, 200)
    return () => clearInterval(h)
  }, [e.pause, changer])

  const l = e.lignes[e.i]
  const auto = automatique(e), total = totalRepetitions(e), a = aFaireIci(e)
  const tempo = e.tempo ?? 3
  useEffect(() => {
    const m = Date.now()
    if (e.pause) taire()
    else if (e.phase === 'repos') programmer(bipsRepos((e.finRepos - m) / 1000))
    else if (e.phase === 'serie' && e.chrono !== null) programmer(auto && l.unite === 'rep' ? bipsRepetitions((e.chrono - m) / 1000, total, tempo, commenceParLEffort(l.exercice)) : bipsChrono((e.chrono - m) / 1000, l.min, l.max))
    else taire()
  }, [e.phase, e.finRepos, e.chrono, e.pause, l.min, l.max, total, l.unite, auto, tempo, sonRelance])
  useEffect(() => {
    // l'app a été fermée pendant une série guidée : à la réouverture, on ne la compte pas
    const x = actuel.current, m = Date.now()
    if (!x.pause && x.phase === 'serie' && automatique(x) && x.chrono !== null && !estCardio(x)) changer(m < x.chrono ? { ...x, chrono: null } : interrompre(x, m))
    return taire
  }, [changer])

  const finir = async () => {
    const prevus = d.profil && joursPrevus(d.programme, d.profil, Date.now())
    // un cardio ne compte pour la semaine que si elle n'est faite que de cardio
    const f = terminer(actuel.current, Date.now(), prevus && (!cardio || prevus.cardioSeul) ? prevus.jours : undefined)
    try {
      await enregistrer(f ? { encours: null, seances: [f] } : { encours: null })
      remplacerPar(f ? `seance/fin/${f.id}` : 'programme')
    } catch { /* le message est affiché, la séance reste ouverte */ }
  }

  const toucher = (x: MouseEvent) => {
    // en cardio, un toucher par mégarde ne doit pas arrêter 20 minutes d'effort
    if (cardio || (x.target as Element).closest('button,input,label,a,.juste-avant') || ecrivait.current) return
    agir()
  }
  const agir = () => {
    // un double toucher ne valide pas deux séries
    if (e.phase !== 'serie' || Date.now() - changeA.current < 800) return
    const m = Date.now()
    if (auto) {
      // guidé : toucher veut dire « je m'arrête ici »
      if (e.chrono === null || m < e.chrono) return
      return changer(seriefinie(e, d.historique, m), true)
    }
    if (l.unite === 's') {
      if (e.chrono === null) return changer(lancerChrono(e, m))
      if (m < e.chrono) return
    }
    changer(seriefinie(e, d.historique, m), true)
  }
  const cadre = (classe: string, contenu: ReactNode) => (
    <>
    <div className={`seance ${classe}`} onClick={classe.includes('effort') ? toucher : undefined}
      onPointerDown={() => {
        // fermer le clavier en touchant l'écran ne doit pas valider la série
        ecrivait.current = document.activeElement instanceof HTMLInputElement
        void reveillerSon().then((oui) => oui && setSonRelance((n) => n + 1))
      }}>
      {probleme && <p role="alert" className="erreur bandeau">{probleme}</p>}
      {contenu}
    </div>
    {/* hors de la séance : toucher le panneau ne doit pas compter pour une série */}
    {ouvert === 'note' && note && <FeuilleNote nom={e.lignes[note.i].nom} note={e.lignes[note.i].note} fermer="seance" changer={(x) => changer(annoter(actuel.current, x, note.i), true)} />}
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
  const texteEnsuite = ensuite && <p className="avant">Ensuite : <b>{ensuite.nom}, {texteQuantite(ensuite.min, ensuite.max, ensuite.unite)}{ensuite.unite === 'rep' ? ' fois' : ''}</b></p>
  const cote = l.cote ? ` ${texteCote(l.cote)}` : ''
  const conseil = a.chauffe ? `${PART[a.k]}. Ne compte pas.` : l.faites.length === 0 ? l.conseil?.texte : undefined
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
                const m = Date.now(), z = nouvelleLigne(y, d.profil!)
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
  if (e.pause) {
    const m = Date.now(), outils = !cardio && e.phase !== 'bilan'
    return cadre('calme en-pause', (
      <>
        <div className="milieu"><h1>Pause</h1><p className="serie">{e.nom}</p></div>
        {outils && (
          <div className="outils">
            {e.phase === 'serie' && !e.baisse && <button onClick={() => aller('seance/remplacer')}><Icone n="echange" />Remplacer</button>}
            {e.phase === 'repos' && <button onClick={() => changer(pasFinie({ ...e, pause: null }))}><Icone n="refaire" />Refaire</button>}
            <button onClick={() => changer(passerExercice({ ...e, pause: null }, d.historique, m))}><Icone n="suivant" />Passer</button>
            <button onClick={() => changer(ajouterSerie(reprendre(e, m), d.historique))}><Icone n="plus" />1 série</button>
          </div>
        )}
        <button className="principal" onClick={() => { setSur(false); changer(reprendre(e, m)) }}><Icone n="jouer" />Reprendre</button>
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
  const avis = note && <div className="mon-avis"><ChoixDifficulte n={note.serie.difficulte} changer={(difficulte) => corrige({ difficulte })} /><BoutonNote note={e.lignes[note.i].note} onClick={() => aller('seance/note')} /></div>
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
            {z.charge && <Nombre nom="Poids noté" unite="kg" deux={z.deux} valeur={note.serie.poids} pas={PAS_KG} max={1000} vide changer={(poids) => corrige({ poids })} />}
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
    const lire = (): Etat3D => {
      const x = actuel.current, m = Date.now()
      const fin = derniereFaite(x)?.serie, depuis = (fin && paliers(fin).at(-1)!.le) ?? m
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
    const poids = l.charge && <Nombre nom={e.phase === 'repos' ? 'Poids suivant' : 'Poids'} unite={e.phase === 'repos' ? 'kg ensuite' : 'kg'} deux={l.deux} valeur={e.poids} pas={PAS_KG} max={1000} vide changer={(x) => changer(poidsSuivant(actuel.current, x), e.phase === 'repos')} />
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
          ? <Salle3D lire={lire} nom={l.nom} pret={() => { sallePrete.current = true }} couleurs={d.preferences.couleurs} basculer={() => { enregistrer({ preferences: { ...d.preferences, couleurs: !d.preferences.couleurs } }).catch(() => {}) }} />
          : <div className="consigne"><p>{cat.get(l.exercice)?.consigne}</p></div>}
        {conseil && (prep || e.phase === 'repos') && <p className="conseil">{conseil}</p>}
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
              {paliersNotes && choixTour ? null : choixTour && note ? fait.charge && <Nombre nom="Poids noté" unite="kg" deux={fait.deux} valeur={note.serie.poids} pas={PAS_KG} max={1000} vide changer={(x) => corrige({ poids: x })} /> : poids}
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
        <div className="apres"><Dessin id={l.exercice} /><p><small>À la fin du repos</small><b>{l.nom}</b><small>{quelleSerie(a, l.groupe)} · {texteQuantite(a.min, a.max, l.unite)}{cote}{e.poids !== null && ` · ${texteKilos(e.poids, l.deux)}`}</small></p></div>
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
          <h1>{!note ? 'Rien n’est noté' : cardio ? 'Bien joué' : 'Tout est fait'}</h1>
          <p className="serie">{e.nom}</p>
        </div>
        {correction}
        {passes.length > 0 && (
          <ul className="liste" aria-label="Exercices passés">
            {passes.map(({ z, i }) => <li key={z.id}><button className="ligne" onClick={() => changer(faireQuandMeme(e, i, d.historique))}><Dessin id={z.exercice} /><span className="deux-lignes"><b>{z.nom}</b><small>Passé</small></span><em>Faire</em></button></li>)}
          </ul>
        )}
        {note && !cardio && <button className="secondaire" onClick={() => changer(ajouterSerie(e, d.historique))}><Icone n="plus" />1 série</button>}
        <button className="principal" onClick={finir}>{note ? 'Terminer' : 'Fermer'}</button>
      </>
    ))
  }

  const avant = derniereFois(l.exercice, d.historique, l.place)
  const chrono = l.unite === 's' && e.chrono !== null ? Math.floor((t - e.chrono) / 1000) : null
  const invite = l.unite === 'm' ? 'Distance finie' : l.unite !== 's' ? 'Série finie' : e.chrono === null ? 'Démarrer' : chrono! < 0 ? 'En place…' : 'Arrêter'
  const rappel = l.faites.length > 0 ? ['Aujourd’hui', texteSeries(l.faites, l.unite, l.deux)] : avant ? ['Dernière fois', texteSeries(avant.series, l.unite, avant.deux)] : null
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
          : <p className="geant">{a.min === a.max ? a.min : `${a.min} à ${a.max}`}</p>}
        <p className="serie">{baisse ? `${texteQuantite(l.min, l.max, 'rep')} répétitions${cote}, sans repos` : chrono !== null && chrono >= 0 ? `objectif ${texteQuantite(l.min, l.max, 's')}` : UNITES[l.unite] + cote}</p>
      </div>
      {l.charge && <Nombre nom="Poids" unite="kg" deux={l.deux} valeur={e.poids} pas={PAS_KG} max={1000} vide changer={(poids) => changer({ ...actuel.current, poids })} />}
      {baisse && <p className="avant">20{'\u00a0'}% de moins, au demi-kilo.</p>}
      {conseil && <p className="conseil">{conseil}</p>}
      {!a.chauffe && !baisse && texteEnsuite && l.faites.length > 0 && rappel && <p className="avant">{rappel[0]} <b>{rappel[1]}</b></p>}
      {a.chauffe || baisse ? texteEnsuite : texteEnsuite ? texteEnsuite
        : l.kg && !rappel ? <p className="avant">Charge officielle : {texteKg(l.exercice, l.kg)}. Commence plus léger si besoin.</p> : rappel ? <p className="avant">{rappel[0]} <b>{rappel[1]}</b></p> : l.charge && e.poids === null && <p className="avant">Choisis un poids facile à maîtriser.</p>}
      {sauter}
      {sansElle}
      <button className="principal" onClick={agir}>{baisse ? 'Baisse finie' : invite}</button>
    </>
  ))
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
