import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { appliquer, charger, chargesARevoir, ConflitRestauration, ConflitSeance, enFile, enregistrer as garder, memeSeance, proprietaireDe, renommerExercice, toutEffacer, VIDE, type Donnees, type Ecriture } from './donnees/base'
import { proposer } from './donnees/coach'
import { differe } from './ecrans/Differe'
import { commencerCourse } from './donnees/course'
import { catalogue } from './donnees/exercices'
import type { Hyrox } from './donnees/hyrox'
import { noterPesee } from './donnees/objectifs'
import { lireProfil, type Brouillon, type Profil } from './donnees/profil'
import { butGagne, reunirButs } from './donnees/trophees'
import { debuter, dupliquer, nouvelId, type Ligne, type Programme as Prog, type Seance } from './donnees/programme'
import { seancePrete } from './donnees/semaine'
import { CARDIO, commencer, mettreEnPause, revenirEnSeance, type Preferences } from './donnees/seance'
import { signaler } from './coche'
import { noterVue, type Nouveaute } from './nouveautes'
import { ESSAI, PREFIXE } from './identite'
import { ajouterExemple, exempleLa } from './donnees/exemple-essai'
import { Boutique } from './ecrans/Boutique'
import { Ecran as Cadre, Feuille, Icone, TRACES } from './ecrans/Cadre'
import { Personnage } from './ecrans/Dessin'
import { complete, Question } from './ecrans/Questions'
import { Salle } from './ecrans/Salle'
import { AccueilSport, ChoisirMode, ChoisirSport, SeancesSport } from './ecrans/Sport'
import { CourseEnCours, FinCourse } from './ecrans/CourseHyrox'
import { FinSeance, SeanceEnCours } from './ecrans/Seance'
import { Trophees } from './ecrans/Trophees'
import { useHorsLigne } from './hors-ligne/enregistrer'
import { bientot } from './amis/cercle'
import { oublier, SERVEUR, useConnexion } from './compte/client'
import { LISTES } from './synchro/fiches'
import { apresEcriture, maintenant } from './synchro/moteur'
import { demarrerApp } from './demarrage'
import { reveillerSon } from './sons'
import { aller, ECRANS, enArriere, finirQuestions, lireAdresse, NOMBRE_QUESTIONS, noterNavigation, remplacerPar, retour, type Ecran } from './navigation'

const MesAmis = differe(() => import('./ecrans/Amis').then((m) => m.MesAmis))
const Arrivee = differe(() => import('./ecrans/Arrivee').then((m) => m.Arrivee))
const Recuperation = differe(() => import('./ecrans/Recuperation').then((m) => m.Recuperation))
const Moi = differe(() => import('./ecrans/Moi').then((m) => m.Moi))
const Programme = differe(() => import('./ecrans/Programme').then((m) => m.Programme))
const Progres = differe(() => import('./ecrans/Progres').then((m) => m.Progres))
const ongletsDifferes = { programme: Programme, progres: Progres, moi: Moi }

const TRAITS: Record<Ecran, string> = {
  salle: 'M2 12h2M20 12h2M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10',
  programme: 'M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  progres: 'M4 19V5M4 19h16M8 15l4-5 3 3 5-7',
  moi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4.5 4-6.5 8-6.5s7 2 8 6.5',
}

/** Un message court en bas de l'écran, avec « Annuler » quand on peut revenir en arrière. apres : l'état juste après le geste, pour n'annuler que lui. */
type Message = { texte: string; refaire?: Ecriture; apres?: Donnees }
/** Ce qui part vers le compte : inutile de réveiller le réseau à chaque série de la séance en cours. */
const voyage = (x: Ecriture) => !!x.seances || !!x.supprimer || LISTES.some((k) => k in x)
/** La coche verte : une info que la personne vient de modifier ou d'ajouter. La séance ouverte s'en occupe elle-même. */
const aDire = (x: Ecriture) => !('encours' in x) && !x.supprimer && (!!x.seances || !!x.genes || LISTES.some((k) => k in x))

/** Le personnage du profil est connu de tous les dessins. */
export function App() {
  const [perso, setPerso] = useState<Profil['personnage']>('homme')
  return <Personnage value={perso}><Ecrans surPersonnage={setPerso} /></Personnage>
}

function Ecrans({ surPersonnage }: { surPersonnage: (x: Profil['personnage']) => void }) {
  const [lieu, setLieu] = useState(() => lireAdresse(location.hash))
  const [d, setD] = useState<Donnees | undefined>(undefined)
  const [conflit, setConflit] = useState('')
  const enSeance = useRef('seance' in lieu)
  const actuelles = useRef(d)
  // Deux gestes peuvent se suivre avant le prochain rendu de React.
  const montrer = useCallback((x: Donnees | undefined) => {
    actuelles.current = x
    setD(x)
  }, [])
  const [annulable, poserMessage] = useState<Message | null>(null)
  /** Quand le message est arrivé : noté tout de suite, car le changement d'écran qui suit ne doit pas l'emporter avec « Annuler ». */
  const depuis = useRef(0)
  const setAnnulable = useCallback((m: Message | null) => { depuis.current = Date.now(); poserMessage(m) }, [])
  const [probleme, setProbleme] = useState('')
  /** « Quoi de neuf », une fois après une mise à jour. */
  const [neuf, setNeuf] = useState<Nouveaute | null>(null)
  const brouillon = useRef<Brouillon>({})
  const { pret, nouvelle, phase, installer } = useHorsLigne()
  /** Quelqu'un qui vient d'accepter une invitation voit la ville, même avant de répondre aux questions. */
  const connecte = !!useConnexion()

  useEffect(() => {
    const suivre = () => {
      noterNavigation()
      setLieu(lireAdresse(location.hash))
      // un « Annuler » s'en va quand on passe à autre chose (sauf un achat, dont on regarde l'effet dans la salle)
      if (Date.now() - depuis.current > 800) poserMessage((a) => (a?.refaire?.boutique ? a : null))
    }
    addEventListener('hashchange', suivre)
    return () => removeEventListener('hashchange', suivre)
  }, [])

  const ecritures = useRef(0)
  const persistanceDemandee = useRef(false)
  const aVerifier = useMemo(() => d?.historique.find(chargesARevoir), [d?.historique])
  const signalerConflit = useCallback((message: string) => {
    // Démonter les chronos et les confirmations. Ne jamais rejouer un geste sur l'autre séance.
    setConflit(message)
    montrer(undefined)
    setAnnulable(null)
    setProbleme('')
    remplacerPar('salle')
  }, [montrer, setAnnulable])
  /** Remontre ce que garde le téléphone, après tout ce qui attend d'être écrit. */
  const relire = useCallback(async (depuisSynchro = false) => {
    for (;;) {
      const n = ecritures.current, x = await enFile(charger)
      // un geste est arrivé pendant la lecture : elle ne le contient pas
      if (n !== ecritures.current) continue
      const avant = actuelles.current
      // Une confirmation ouverte avant la synchronisation ne vaut pas pour la nouvelle version.
      if (depuisSynchro && enSeance.current && avant?.encours && !memeSeance(avant, x.encours, proprietaireDe(x))) {
        flushSync(() => signalerConflit('La séance ou le compte a changé pendant la synchronisation.'))
        return
      }
      // tout de suite, pour que le prochain geste parte de ce qui est affiché
      flushSync(() => montrer(x))
      // Relancer après le rattachement, ou quand son profil arrive ensuite.
      if (x.profil && proprietaireDe(x) && (!avant?.profil || proprietaireDe(avant) !== proprietaireDe(x))) {
        bientot(() => actuelles.current ?? null)
      }
      return
    }
  }, [montrer, signalerConflit])
  useEffect(() => demarrerApp({
    afficher: montrer, lire: () => actuelles.current, relire: () => relire(true),
    erreur: setProbleme, nouveaute: setNeuf,
  }), [montrer, relire])

  /** vue : pour « Annuler ». muet : un message s'affiche déjà, la coche ferait double emploi. */
  const enregistrer = useCallback(async (demande: Ecriture, vue?: Donnees, muet = false) => {
    ecritures.current++
    let x = demande
    const a = actuelles.current
    // une séance finie ou corrigée peut atteindre le but précis (pas une restauration, qui amène ses propres trophées)
    if (a && x.seances && !x.buts) {
      const apres = appliquer(a, x).historique
      const l = (a.profil?.cibles ?? []).flatMap((c) => butGagne(c, a.historique, apres, a.buts) ?? [])
      if (l.length) x = { ...x, buts: reunirButs(a.buts, l) }
    }
    // l'écran change tout de suite ; si l'écriture échoue, on le dit et on relit ce qui est vraiment gardé
    if (!vue && a) montrer(appliquer(a, x))
    try {
      if (!a && 'encours' in x) throw new ConflitSeance()
      await garder(x, vue ?? a)
      if (vue) await relire()
      setProbleme('')
      if (!vue && !muet && aDire(demande)) signaler()
      if (voyage(x)) { apresEcriture(); bientot(() => actuelles.current ?? null) }
      // demande au téléphone de ne pas effacer les données quand il manque de place
      if (!persistanceDemandee.current && navigator.storage?.persist) {
        persistanceDemandee.current = true
        void navigator.storage.persist().catch(() => { persistanceDemandee.current = false })
      }
    } catch (e) {
      if (e instanceof ConflitRestauration) {
        await relire().catch(() => {})
        throw e
      }
      if (e instanceof ConflitSeance) {
        signalerConflit('La séance ou le compte a changé. Ton dernier geste ici n’a pas été enregistré.')
        throw e
      }
      setProbleme('L’enregistrement n’a pas marché. Vérifie qu’il reste de la place sur ton téléphone, puis réessaie.')
      await relire().catch(() => {})
      throw e
    }
  }, [relire, montrer, signalerConflit])
  // on quitte l'écran de la séance : elle se met en pause toute seule, rien ne tourne dans le dos
  useEffect(() => {
    const sortie = enSeance.current && !('seance' in lieu)
    enSeance.current = 'seance' in lieu
    const e = actuelles.current?.encours
    // Ne pas interrompre une course ni la séance d'une autre fenêtre depuis l'accueil.
    if (!sortie || conflit || 'fin' in lieu || !e || e.pause || e.course || e.phase === 'bilan') return
    enregistrer({ encours: mettreEnPause(e, Date.now()) }).catch(() => {})
  }, [lieu, enregistrer, conflit])
  // version d'essai : les six séances test arrivent seules, une fois. Ensuite, Mon profil les enlève ou les remet.
  const pourExemple = ESSAI && !!d?.profil && !d.encours
  useEffect(() => {
    const x = actuelles.current
    if (!ESSAI || !pourExemple || !x) return
    try {
      if (localStorage.getItem(`${PREFIXE}exemple`)) return
      localStorage.setItem(`${PREFIXE}exemple`, '1')
    } catch { return }
    if (!exempleLa(x)) enregistrer(ajouterExemple(x, Date.now()), undefined, true).catch(() => {})
  }, [pourExemple, enregistrer])
  const personnage = d?.profil?.personnage
  useLayoutEffect(() => {
    if (personnage) surPersonnage(personnage)
  }, [personnage, surPersonnage])
  useEffect(() => {
    if (!annulable) return
    // un achat laisse plus de temps : l'image de la salle se refait en même temps
    const t = setTimeout(() => setAnnulable(null), annulable.refaire?.boutique ? 15_000 : annulable.refaire ? 8000 : 4000)
    return () => clearTimeout(t)
  }, [annulable])

  if (conflit) {
    const recharger = async () => {
      try {
        await relire()
        remplacerPar('salle')
        setProbleme('')
        setConflit('')
      } catch { setProbleme('Impossible de relire tes données. Réessaie dans un instant.') }
    }
    return (
      <Cadre titre="Séance modifiée" pied={<button className="principal" onClick={recharger}>Actualiser et revenir à l’accueil</button>}>
        <p role="alert">{conflit}</p>
        <p>Les données déjà enregistrées sont conservées. Continue dans une seule fenêtre et vérifie tes séries avant de reprendre.</p>
        {probleme && <p role="alert" className="erreur">{probleme}</p>}
      </Cadre>
    )
  }
  if (probleme && !d) return <Recuperation erreur={probleme} />
  if (!d) return null
  const profil = d.profil
  // les programmes : celui qu'on suit et ceux de côté changent ensemble, et s'annulent ensemble
  const poser = (x: Pick<Ecriture, 'programme' | 'autres'>, texte?: string) => {
    setAnnulable(texte ? { texte, refaire: { programme: d.programme, autres: d.autres }, apres: appliquer(d, x) } : null)
    enregistrer(x, undefined, !!texte).catch(() => {})
  }
  const changerProgramme = (p: Prog, texte?: string) =>
    poser(d.programme?.id === p.id ? { programme: p } : { autres: d.autres.map((x) => (x.id === p.id ? p : x)) }, texte)
  const ajouterProgramme = (p: Prog) => {
    // un programme qu'on vient de créer est celui qu'on veut faire
    poser({ programme: p, autres: [...(d.programme ? [d.programme] : []), ...d.autres] })
    retour('programme')
  }
  const importerIA = async (p: Prog) => {
    const { ajoutIA } = await import('./donnees/creation-ia')
    const ajout = ajoutIA(d, p)
    if (!ajout) throw new Error('Ajout impossible')
    await enregistrer(ajout, undefined, true)
    setAnnulable({ texte: ajout.programme ? 'Programme créé. Choisis tes jours dans les séances.' : 'Ajouté à « Mes programmes ». Ta sélection reste inchangée.' })
    retour('programme')
  }
  const utiliser = (id: string) => {
    const p = [...(d.programme ? [d.programme] : []), ...d.autres].find((x) => x.id === id)
    if (!p) return
    const autres = [...(d.programme && d.programme.id !== id ? [d.programme] : []), ...d.autres.filter((x) => x.id !== id)]
    poser({ programme: debuter(p, Date.now()), autres }, `« ${p.nom} » est en cours.`)
  }
  const supprimerProgramme = (p: Prog) => {
    poser(d.programme?.id === p.id ? { programme: null } : { autres: d.autres.filter((x) => x.id !== p.id) }, `« ${p.nom} » supprimé.`)
    retour('programme')
  }

  const demarrer = (s: Seance) => {
    if (!seancePrete(s)) return
    void reveillerSon()
    if (!d.encours) {
      const cat = catalogue(d.perso), t = Date.now()
      const conseil = (l: Ligne) => proposer(l, cat.get(l.exercice)!, d, t, cat)
      // un cardio se déroule toujours tout seul : la durée est connue
      const cardio = s.id === CARDIO
      enregistrer({ encours: commencer(s, cat, d.historique, nouvelId(), t, cardio ? { ...d.preferences, mode: 'guide' } : d.preferences, cardio ? undefined : conseil) }).catch(() => {})
    }
    remplacerPar('seance')
  }

  const changerPreferences = (preferences: Preferences) => { enregistrer({ preferences }).catch(() => {}) }
  const lancerCourse = (h: Hyrox) => {
    void reveillerSon()
    if (!d.encours && profil) enregistrer({ encours: commencerCourse(h, profil, catalogue(d.perso), nouvelId(), Date.now()) }).catch(() => {})
    remplacerPar('seance')
  }

  if ('seance' in lieu && d.encours?.course) return <CourseEnCours e={d.encours} d={d} menu={lieu.seance === 'plus'} enregistrer={enregistrer} probleme={probleme} />
  if ('seance' in lieu && d.encours && profil) return <SeanceEnCours e={d.encours} d={d} ouvert={lieu.seance === 'remplacer' || lieu.seance === 'note' || lieu.seance === 'historique' ? lieu.seance : null} enregistrer={enregistrer} probleme={probleme} />
  if ('fin' in lieu) {
    const f = d.historique.find((x) => x.id === lieu.fin)
    if (f?.course) return <FinCourse f={f} historique={d.historique} buts={d.buts} enregistrer={enregistrer} />
    if (f) return <FinSeance f={f} historique={d.historique} buts={d.buts} enregistrer={enregistrer} />
  }
  if ('rejoindre' in lieu) return <Arrivee key={lieu.rejoindre} code={lieu.rejoindre} d={d} />
  const alerte = probleme && <p role="alert" className="erreur bandeau">{probleme}</p>
  if ('questions' in lieu && (!profil || profil.rapide)) {
    // quelqu'un qui faisait du sport ouvre « Ma salle » : ce qu'il a déjà dit est repris
    if (profil && !brouillon.current.personnage) brouillon.current = { personnage: profil.personnage, cibles: profil.cibles, ...(profil.age && { age: profil.age }), ...(profil.taille !== undefined && { taille: profil.taille }), ...brouillon.current }
    // après un rechargement, on reprend à la première question sans réponse
    let n = lieu.questions
    for (let i = 1; i < n; i++) if (!complete(i, brouillon.current)) n = i
    return (
      <>
        {alerte}
        <Question
          key={n}
          n={n}
          depart={brouillon.current}
          surRetour={() => (n > 1 ? retour(`questions/${n - 1}`) : enArriere('salle'))}
          surSuite={async (b) => {
            brouillon.current = b
            if (n < NOMBRE_QUESTIONS) return aller(`questions/${n + 1}`)
            const p = lireProfil({ cibles: [], ...b })
            if (p) await enregistrer({ profil: p, ...(d.sport.mode === 'sport' && { sport: { ...d.sport, mode: 'salle' as const } }), ...(b.poids && { pesees: noterPesee(d.pesees, b.poids, Date.now()) }) }).then(finirQuestions, () => {})
          }}
        />
      </>
    )
  }
  const effacer = async () => {
    await oublier(() => toutEffacer(d))
    brouillon.current = {}
    setAnnulable(null)
    montrer(VIDE)
    void maintenant()
    aller('salle')
  }
  const ecrire = (x: Ecriture, a?: Message) => {
    // l'image de la salle se garde toute seule : elle n'efface pas un « Annuler » en cours
    if (!x.photo) setAnnulable(a ? { ...a, apres: appliquer(d, x) } : null)
    enregistrer(x, undefined, !!a).catch(() => {})
  }
  const ecran: Ecran = 'ecran' in lieu ? lieu.ecran : 'salle'
  const page = 'page' in lieu ? lieu.page : []
  /** « Mon sport » : l'accueil et l'onglet Programme changent, le reste s'adapte. */
  const sportif = !!profil && d.sport.mode === 'sport'
  // le rappel de la séance ouverte : à l'accueil et dans Programme, là où on la reprend. Ailleurs, un point sur l'onglet suffit.
  const bandeau = ecran === 'salle' ? !page.length : ecran === 'programme' && page[0] !== 'mois' && !['creer', 'ajouter', 'remplacer', 'mois', 'reglages', 'hyrox'].includes(page[1])

  const gestes = {
    d, page, changer: changerProgramme, ajouter: ajouterProgramme, importerIA, utiliser, supprimer: supprimerProgramme, changerPreferences, demarrer, lancerCourse,
    validerProfilIA: (profil: Profil) => enregistrer({ profil }, undefined, true),
    dupliquer: (p: Prog) => ajouterProgramme(dupliquer(p, `${p.nom.slice(0, 32)} (copie)`, Date.now())),
    changerPerso: (perso: Donnees['perso']) => enregistrer({ perso }), renommer: (id: string, nom: string) => ecrire(renommerExercice(d, id, nom)),
  }

  return (
    <>
      {nouvelle && (
        <div className="nouvelle" role="status" aria-atomic="true">
          <span>{phase === 'seance' ? 'Termine ta séance avant la mise à jour' : phase === 'fenetres' ? 'Ferme les autres fenêtres de Fit App' : phase === 'erreur' ? 'Échec de la mise à jour' : phase === 'attente' ? 'Mise à jour en attente' : 'Nouvelle version'}</span>
          <button type="button" onClick={installer} disabled={phase === 'installation'}>
            {phase === 'installation' ? 'Installation…' : phase === 'disponible' ? 'Mettre à jour' : 'Réessayer'}
          </button>
        </div>
      )}
      {alerte}
      {aVerifier && ecran === 'salle' && !page.length && <a className="bandeau" href={`#/progres/seance/${aVerifier.id}`}>Poids hors limite à vérifier · {aVerifier.nom}</a>}
      {ecran === 'salle' && (page[0] === 'trophees' ? <Trophees d={d} /> : page[0] === 'boutique' && profil ? <Boutique d={d} page={page[1]} ecrire={ecrire} /> : page[0] === 'sport' ? <ChoisirSport d={d} ecrire={ecrire} /> : page[0] === 'amis' && (ESSAI || ((profil || connecte) && SERVEUR)) ? <MesAmis d={d} page={page.slice(1)} titre={sportif ? 'Mon sport' : 'Ma salle'} />
        : <>{sportif ? <AccueilSport d={d} page={page} ecrire={ecrire} /> : <Salle {...gestes} />}{page[0] === 'mode' && <ChoisirMode d={d} ecrire={ecrire} />}</>)}
      {ecran === 'programme' && sportif && <SeancesSport d={d} page={page} ecrire={ecrire} />}
      {ecran === 'programme' && !sportif && (
        <Programme {...gestes} />
      )}
      {ecran === 'progres' && <Progres d={d} page={page} ecrire={ecrire} enregistrer={enregistrer} />}
      {ecran === 'moi' && <Moi d={d} page={page} pret={pret} ecrire={ecrire} dire={(texte) => setAnnulable({ texte })} enregistrer={(x) => { setAnnulable(null); return enregistrer(x, d) }} effacer={effacer} />}
      {neuf && ecran === 'salle' && !page.length && !d.encours && (
        <Feuille titre="Quoi de neuf" fermer={() => { noterVue(); setNeuf(null) }}>
          <ul className="neuf">{neuf.lignes.map((x) => <li key={x}><Icone n="fait" />{x}</li>)}</ul>
        </Feuille>
      )}
      {annulable && (
        <div className="message">
          <p role="status">
            <span>{annulable.texte}</span>
            {annulable.refaire && <button onClick={() => { enregistrer(annulable.refaire!, annulable.apres).catch(() => {}); setAnnulable(null) }}>Annuler</button>}
          </p>
        </div>
      )}
      {d.encours && bandeau && (
        <button className={sportif ? 'en-cours salle-en-pause' : 'en-cours'} onClick={() => { void reveillerSon(); enregistrer({ encours: revenirEnSeance(d.encours!, Date.now()) }).catch(() => {}); aller('seance') }}>
          <span><small>{sportif ? 'Salle en pause' : 'Séance en cours'}</small><b>{d.encours.nom}</b></span><i><Icone n="jouer" />Reprendre</i>
        </button>
      )}
      <nav aria-label="Menu">
        {ECRANS.map((e) => (
          <a key={e.id} href={`#/${e.id}`} aria-current={e.id === ecran ? 'page' : undefined} onPointerDown={() => {
            if (e.id === 'salle' || (e.id === 'programme' && sportif)) return
            void ongletsDifferes[e.id].preparer()
          }} onClick={(x) => {
            // toucher l'écran où l'on est ramène à son début
            if (e.id !== ecran) return
            x.preventDefault()
            retour(e.id)
          }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={sportif && e.id === 'salle' ? TRACES[d.sport.principal ?? 'basket'] : TRAITS[e.id]} /></svg>
            <span>{sportif && e.id === 'salle' ? 'Mon sport' : sportif && e.id === 'programme' ? 'Planning' : e.nom}</span>
            {e.id === 'programme' && d.encours && !bandeau && <i className="point-seance" role="img" aria-label="séance en cours" />}
          </a>
        ))}
      </nav>
    </>
  )
}
