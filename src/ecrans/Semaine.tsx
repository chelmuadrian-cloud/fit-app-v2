import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import type { Pose } from '../donnees/agenda'
import { catalogue, favorisDabord, nomDOrigine, possible } from '../donnees/exercices'
import { bilanPartiel } from '../donnees/seance'
import { musculation, repereDebutant } from '../donnees/coach'
import { minutes, type Seance } from '../donnees/programme'
import { journeeSport, moisSport, nomComplet } from '../donnees/sport'
import { texteDate } from '../donnees/progres'
import {
  affichageJour, CARDIO_MINUTES, cardiosDe, court, datesAVenir, debutJour, dejaLe, deplacer, dernierJour, enDate, enlever, enleverCardio, etatSemaine, faitQuand, faitesLe, jourDe, joursDe, JOURS_SEMAINE, lireDate, lundi, mois, nomCardio, nomCase, numeroJour,
  plein, plusJours, poserCardio, prevoir, prevuPret, sauter, seanceCardio, seancePrete, semaineDe, texteJour, texteJourCourt, texteJours, texteMois, trouverPrevu, type Etat, type Prevu, type PrevuEtat, type Quoi,
} from '../donnees/semaine'
import { aller, remplacerPar, retour } from '../navigation'
import { Favori } from './Apercu'
import { useChoix, Compteur, Ecran, Feuille, Icone, Ligne, Rond, Segments, Vide, type Trace } from './Cadre'
import { Dessin } from './Dessin'
import type { Contexte } from './Programme'

export const majuscule = (x: string) => x[0].toUpperCase() + x.slice(1)

/** Sept boutons, du lundi au dimanche. bloques : ceux qu'on ne peut pas choisir. */
export function Jours({ nom, choisis, bloques = [], basculer }: { nom: string; choisis: number[]; bloques?: number[]; basculer: (jour: number) => void }) {
  return (
    <div className="jours" role="group" aria-label={nom}>
      {JOURS_SEMAINE.map((j, i) => <button key={j} aria-label={j} aria-pressed={choisis.includes(i)} disabled={bloques.includes(i)} onClick={() => basculer(i)}>{court(i)}</button>)}
    </div>
  )
}

export const DIT: Record<Etat, string> = { fait: 'fait', saute: 'sauté', manque: 'pas fait', aujourdhui: '', prevu: '', passe: '' }

/** Balayer de côté. Un balayage ne compte pas comme un toucher. */
function useBalayer(sens: (s: 1 | -1) => void) {
  const depart = useRef<[number, number] | null>(null), avale = useRef(false)
  return {
    onPointerDown: (e: PointerEvent) => { depart.current = [e.clientX, e.clientY]; avale.current = false },
    onPointerUp: (e: PointerEvent) => {
      const d = depart.current
      depart.current = null
      if (!d) return
      const x = e.clientX - d[0], y = e.clientY - d[1]
      if (Math.abs(x) < 40 || Math.abs(x) < 1.5 * Math.abs(y)) return
      avale.current = true
      sens(x < 0 ? 1 : -1)
    },
    onPointerCancel: () => { depart.current = null },
    onClickCapture: (e: { stopPropagation: () => void; preventDefault: () => void }) => { if (avale.current) { avale.current = false; e.stopPropagation(); e.preventDefault() } },
  }
}

/** fini : tout est fait. manque : pas fait cette semaine. dessin : sous la date. dit : lu à voix haute. */
export type JourBande = { fini: boolean; manque: boolean; libre: boolean; dessin: ReactNode; dit: string }
/** Le symbole de ce qui est prévu ou fait : deux au plus. */
export const Marques = ({ l }: { l: { n: Trace; fait?: boolean; non?: boolean }[] }) => l.length > 0 && <i className={`ses-sports ${l.length > 1 ? 'deux-sports' : ''}`}>{l.slice(-2).map((x, i) => <i key={i} className={x.fait ? 'fait' : x.non ? 'non' : ''}><Icone n={x.n} /></i>)}</i>
/** Une semaine en sept cases, avec la date. La même dans « Ma salle » et « Mon sport ». On change de semaine avec les flèches ou en balayant. mois : l'adresse du mois, sous le titre de cette semaine. */
export function BandeSemaine({ semaine, changerSemaine, choisi, toucher, jours, mois }: { mois?: string; semaine: number; changerSemaine: (lundi: number) => void; choisi?: number; toucher: (jour: number) => void; jours: JourBande[] }) {
  const t = Date.now(), ici = lundi(t), avant = plusJours(semaine, -7), apres = plusJours(semaine, 7)
  const [sens, setSens] = useState('')
  const vers = (l: number) => {
    if (l < plusJours(ici, -52 * 7) || l > dernierJour(t)) return
    setSens(l > semaine ? 'suite' : 'retour')
    changerSemaine(l)
  }
  const balayer = useBalayer((s) => vers(s > 0 ? apres : avant)), titre = texteMois(semaine)
  return (
    <div className="ma-semaine">
      <div className="semaine-nav">
        <Rond n="retour" nom="Semaine d’avant" onClick={() => vers(avant)} />
        {semaine === ici ? (mois ? <a href={`#/${mois}`}><b>{titre}</b><small>Voir le mois</small></a> : <h2>{titre}</h2>) : <button onClick={() => vers(ici)}><b>{titre}</b><small>Aujourd’hui</small></button>}
        <Rond n="droite" nom="Semaine d’après" onClick={() => vers(apres)} />
      </div>
      <div key={semaine} className={`bande ${sens}`} role="group" aria-label={`Semaine du ${texteJour(semaine, t)}`} {...balayer}>
        {jours.map((x, i) => {
          const j = plusJours(semaine, i)
          return (
            <button key={j} className={`${x.fini ? 'fini' : x.manque ? 'rate' : ''} ${x.libre ? 'libre' : ''}`} aria-pressed={choisi === undefined ? undefined : j === choisi} aria-current={j === debutJour(t) ? 'date' : undefined}
              aria-label={`${texteJour(j, t)}\u00a0: ${x.dit || 'rien de prévu'}`} onClick={() => toucher(j)}>
              <span>{court(i)}</span>
              <time>{new Date(j).getDate()}</time>
              {x.dessin}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** La semaine du programme en cours : une haltère quand une séance est prévue, un cœur pour le cardio seul, une coche quand c'est fait. */
export function Bande({ prog, cat, d, semaine, ...reste }: Pick<Contexte, 'prog' | 'cat' | 'd'> & { semaine: number; changerSemaine: (lundi: number) => void; choisi?: number; toucher: (jour: number) => void; mois?: string }) {
  const t = Date.now(), { etats } = semaineDe(prog, d.historique, t, semaine)
  return <BandeSemaine {...reste} semaine={semaine} jours={JOURS_SEMAINE.map((_, i) => {
    const j = plusJours(semaine, i), { reste: aFaire, decalees, faites } = affichageJour(etats, d.historique, j)
    const fait = faites.length > 0, seances = aFaire.filter((x) => 'seance' in x.c)
    return {
      fini: fait && !aFaire.length, manque: semaine === lundi(t) && aFaire.some((x) => x.etat === 'manque'), libre: !aFaire.length && !fait && !decalees.length,
      dit: [...aFaire.map((x) => [nomCase(x.c, prog, cat), DIT[x.etat]].join(' ').trim()), ...decalees.map((x) => nomCase(x.c, prog, cat) + ' ' + faitQuand(x.f!)), ...faites.map((f) => f.nom + ' fait')].join(', '),
      dessin: <Marques l={[...(fait ? [{ n: 'fait' as const, fait: true }] : decalees.length ? [{ n: 'calendrier' as const }] : []), ...(aFaire.length ? [{ n: seances.length ? 'haltere' as const : 'coeur' as const, non: aFaire.every((x) => x.etat === 'saute') }] : [])]} />,
    }
  })} />
}

const MINUTES_DEPART = 20
export const frequence = (c: Pose) => (c.une ? 'Une fois' : c.vers ? 'Déplacée' : 'Chaque semaine')

/** Un jour : ce qui y est prévu ou fait, puis de quoi y prévoir autre chose. base : l'écran d'où il s'ouvre. ici : son adresse. suite : la fin de l'adresse. */
export function UnJour({ base, ici, date, suite, ...c }: Contexte & { base: string; ici: string; date: string; suite: string[] }) {
  const { prog, cat, d, changer } = c
  const [souvent, setSouvent] = useState(false)
  const jour = jourDe(date), t = Date.now()
  const [quoi, action] = suite
  if (quoi === 'cardio') return <ChoisirCardio {...c} fermer={ici} choisir={(cardio) => {
    const m = cardiosDe(prog, t).find((x) => x.cardio === cardio)?.minutes ?? MINUTES_DEPART, q = prevoir(prog, { cardio, minutes: m }, jour, action === 'semaine', t)
    changer(q)
    const x = etatSemaine(q, [], t, jour).find((y) => y.c.t === jour && 'cardio' in y.c && y.c.cardio === cardio)
    remplacerPar(x ? `${ici}/${x.c.id}` : ici)
  }} />
  const x = quoi ? trouverPrevu(prog, jour, quoi) : undefined
  if (x && (action === 'deplacer' || action === 'toutes')) return <Deplacer {...c} x={x} toutes={action === 'toutes'} base={base} ici={ici} />
  if (x) return <UnPrevu key={x.id} {...c} x={x} base={base} ici={ici} />
  const l: PrevuEtat[] = etatSemaine(prog, d.historique, t, jour).filter((y) => y.c.t === jour)
  const faites = faitesLe(d.historique, jour).filter((f) => !l.some((y) => y.f === f))
  const sports = base.endsWith('/mois') ? journeeSport(d.sport, d.historique, jour).prevues : []
  const ouvert = jour >= debutJour(t) && jour <= dernierJour(t)
  const tete = (y: Quoi) => ('seance' in y ? <span className="badge" aria-hidden="true"><Icone n="haltere" /></span> : <Dessin id={y.cardio} taille="petit" />)
  const reste: Quoi[] = [...prog.seances.map((s) => ({ seance: s.id })), ...cardiosDe(prog, t)].filter((y) => !dejaLe(prog, y, jour))
  return (
    <Feuille titre={majuscule(texteJour(jour, t))} fermer={base}>
      {(l.length > 0 || faites.length > 0) && (
        <ul className="liste">
          {l.map(({ c: y, etat, f }) => (
            <li key={y.id}><a className="ligne" href={`#/${f ? `progres/seance/${f.id}` : `${ici}/${y.id}`}`}>{tete(y)}<span className="deux-lignes"><b>{nomCase(y, prog, cat)}</b><small>{!f && !y.saute && !prevuPret(prog, y) ? 'À compléter' : f && bilanPartiel(f) || frequence(y)}</small></span>
              {DIT[etat] && <em>{f && debutJour(f.debut) !== jour ? `fait ${court(numeroJour(f.debut)).toLowerCase()}` : DIT[etat]}</em>}<Icone n="droite" /></a></li>
          ))}
          {faites.map((f) => <Ligne key={f.id} nom={f.nom} valeur={bilanPartiel(f) ?? 'fait'} vers={`progres/seance/${f.id}`} />)}
        </ul>
      )}
      {sports.length > 0 && <ul className="liste">{sports.map(({ id, sport }) => <li key={id}><span className="ligne"><Icone n={sport.quoi} /><span className="deux-lignes"><b>{nomComplet(sport)}</b><small>Prévu dans Mon sport</small></span></span></li>)}</ul>}
      {ouvert && !plein(prog, t) ? (
        <>
          <h2>Prévoir</h2>
          <Segments nom="Combien de fois" valeur={souvent ? 'semaine' : 'une'} choix={[['une', 'Une fois'], ['semaine', 'Chaque semaine']]} choisir={(y) => setSouvent(y === 'semaine')} />
          <ul className="liste">
            {reste.map((y) => {
              const s = 'seance' in y && prog.seances.find((z) => z.id === y.seance), nom = nomCase(y, prog, cat)
              return <li key={s ? s.id : nom}><button className="ligne" aria-label={`Prévoir ${nom}`} onClick={() => changer(prevoir(prog, y, jour, souvent, Date.now()))}>{tete(y)}<span className="deux-lignes"><b>{nom}</b>{s && <small>{seancePrete(s) ? `${minutes(s, cat, d.preferences.mode, d.preferences.tempo)}\u00a0min` : 'À compléter'}</small>}</span><Icone n="plus" /></button></li>
            })}
            <Ligne nom={cardiosDe(prog, t).length ? 'Autre cardio' : 'Cardio'} vers={`${ici}/cardio${souvent ? '/semaine' : ''}`} />
          </ul>
        </>
      ) : !l.length && !faites.length && <Vide n="calendrier">{jour < t ? 'Rien ce jour-là' : 'Trop loin pour prévoir'}</Vide>}
    </Feuille>
  )
}

/** La première séance présente le choix. Ensuite, le mode reste accessible sans lancer le chrono. */
export function DepartSeance({ s, d, cat, demarrer, vers }: Pick<Contexte, 'd' | 'demarrer' | 'cat'> & { s: Seance; vers: string }) {
  if (d.encours || !seancePrete(s)) return null
  if (!d.historique.some(musculation)) return <a className="principal" href={vers}><Icone n="jouer" />Commencer</a>
  const mode = d.preferences.mode === 'guide' ? 'Guidé' : 'Libre'
  const repere = !d.programme?.hyrox && repereDebutant(s, cat, d, Date.now())
  return <div className="depart-seance">
    {repere && <p className="repere-debutant">{repere}</p>}
    <a className="secondaire" aria-label={`Mode ${mode}, modifier`} href={vers}>{mode}<Icone n="reglage" /></a>
    <button className="principal" onClick={() => demarrer(s)}><Icone n="jouer" />Commencer</button>
  </div>
}

/** Une chose prévue : la commencer, la déplacer, l'enlever. Passée sans être faite : la faire, la déplacer ou la sauter. */
function UnPrevu({ prog, cat, d, changer, demarrer, x, base, ici }: Contexte & { x: Prevu; base: string; ici: string }) {
  const [toutes, setToutes] = useState(false)
  const t = Date.now(), passe = x.t < debutJour(t), nom = nomCase(x, prog, cat), cle = 'seance' in x ? x.seance : x.cardio
  const pret = prevuPret(prog, x)
  const faire = () => {
    if (!pret) return
    // une séance d'une semaine passée se fait aujourd'hui : elle change de jour
    if (x.t < lundi(t)) changer(deplacer(prog, x, debutJour(t), false, t))
    aller(`salle/lancer/${cle}`)
  }
  const partir = (p: Contexte['prog'], texte: string) => { changer(p, texte); retour(base) }
  const seance = 'seance' in x && prog.seances.find((s) => s.id === x.seance)
  const pied = !pret ? <a className="principal" href={`#/programme/${prog.id}/ajouter/${cle}`}><Icone n="plus" />Ajouter des exercices</a>
    : d.encours ? null
    : seance && !passe ? <DepartSeance s={seance} d={d} cat={cat} demarrer={demarrer} vers={`#/salle/lancer/${cle}`} />
    : <button className="principal" onClick={faire}><Icone n="jouer" />{!passe ? 'Commencer' : seance ? 'La faire' : 'Le faire'}</button>
  return (
    <Feuille titre={nom} fermer={ici} pied={pied}>
      <p className="petit-texte">{majuscule(texteJour(x.t, t))}, {frequence(x).toLowerCase()}{x.saute ? ', sautée' : ''}{!pret && ' · À compléter'}</p>
      {'cardio' in x && <div className="groupe"><Compteur nom="Durée pour tous les jours" texte={`${x.minutes}\u00a0min`} valeur={x.minutes} min={CARDIO_MINUTES.min} max={CARDIO_MINUTES.max} pas={CARDIO_MINUTES.pas} changer={(m) => changer(poserCardio(prog, x.cardio, m, joursDe(prog, x), t))} /></div>}
      {!x.une && !passe && <Segments nom="Déplacer ou enlever" valeur={toutes ? 'toutes' : 'une'} choix={[['une', 'Seulement ce jour'], ['toutes', 'Toutes les semaines']]} choisir={(y) => setToutes(y === 'toutes')} />}
      <div className="deux">
        <button className="secondaire" onClick={() => aller(`${ici}/${x.id}/${toutes ? 'toutes' : 'deplacer'}`)}><Icone n="calendrier" />Déplacer</button>
        {passe ? 'seance' in x && <button className="secondaire" disabled={x.saute} onClick={() => partir(sauter(prog, x, t), `${nom} sautée.`)}><Icone n="suivant" />Sauter</button>
          : <button className="secondaire danger" onClick={() => partir(enlever(prog, x, toutes, t), `${nom} enlevé${'seance' in x ? 'e' : ''}.`)}><Icone n="poubelle" />Enlever</button>}
      </div>
    </Feuille>
  )
}

/** On touche le nouveau jour. toutes : un jour de la semaine ; sinon une date. */
function Deplacer({ prog, cat, d, changer, x, toutes, base, ici }: Contexte & { x: Prevu; toutes: boolean; base: string; ici: string }) {
  const t = Date.now()
  return <PanneauDeplacer nom={nomCase(x, prog, cat)} x={x} toutes={toutes} fermer={`${ici}/${x.id}`} mois={moisDe(prog, d)} pris={joursDe(prog, x)} deja={(j) => dejaLe(prog, x, j)}
    poser={(jour) => { changer(deplacer(prog, x, jour, toutes, t)); retour(base) }} />
}
/** pris : les jours de la semaine où c'est déjà prévu. deja : la même question, pour une date. */
export function PanneauDeplacer({ nom, x, toutes, fermer, mois, pris, deja, poser }: { nom: string; x: Pose; toutes: boolean; fermer: string; mois: MoisDe; pris: number[]; deja: (jour: number) => boolean; poser: (jour: number) => void }) {
  const t = Date.now()
  return (
    <Feuille titre={`Déplacer ${nom}`} bouton="Annuler" fermer={fermer}>
      <p className="petit-texte">{toutes ? `Chaque semaine, le ${JOURS_SEMAINE[numeroJour(x.t)]}` : majuscule(texteJour(x.t, t))}</p>
      {toutes ? <Jours nom="Nouveau jour, toutes les semaines" choisis={[numeroJour(x.t)]} bloques={pris} basculer={(j) => poser(plusJours(lundi(x.t), j))} />
        : <Calendrier mois={mois} depart={Math.max(x.t, t)} choisi={x.t} bloque={(j) => j < debutJour(t) || j > dernierJour(t) || deja(j)} toucher={poser} />}
    </Feuille>
  )
}

/** Les machines. */
export function ChoisirCardio({ prog, cat, profil, fermer, choisir }: Contexte & { fermer: string; choisir: (cardio: string) => void }) {
  const [tout, setTout] = useState(false)
  const l = [...cat.values()].filter((e) => e.cardio && (tout || possible(e, profil))).sort(favorisDabord)
  return (
    <Feuille titre="Cardio" fermer={fermer} bouton="Fermer">
      {!l.length && <p className="petit-texte">Aucun cardio disponible avec ce matériel.</p>}
      <ul className="liste">
        {l.map((e) => {
          const pose = joursDe(prog, { cardio: e.id })
          return <Ligne key={e.id} tete={<Dessin id={e.id} />} nom={nomCardio(e.nom)} valeur={pose.length ? texteJours(pose) : undefined} onClick={() => choisir(e.id)} />
        })}
        {profil.lieu === 'maison' && !tout && <Ligne nom="Toutes les machines" onClick={() => setTout(true)} />}
      </ul>
    </Feuille>
  )
}

/** Les jours qui reviennent, et les prochaines dates à part. */
export function ChaqueSemaine({ prog, quoi, basculer }: { prog: Contexte['prog']; quoi: Quoi; basculer: (jour: number, jours: number[]) => void }) {
  const jours = joursDe(prog, quoi), dates = datesAVenir(prog, quoi, Date.now())
  return (
    <div className="chaque-semaine">
      <h2>Chaque semaine{dates.length > 0 && <span>, et {texteJourCourt(dates[0])}{dates.length > 1 && ` +${dates.length - 1}`}</span>}</h2>
      <Jours nom="Chaque semaine" choisis={jours} basculer={(j) => basculer(j, jours)} />
    </div>
  )
}

/** Une machine : une durée, des jours. */
export function UnCardio({ prog, cat, d, changerPerso, changer, demarrer, renommer, exercice }: Contexte & { exercice: string }) {
  const e = cat.get(exercice)!
  const pose = cardiosDe(prog, Date.now()).find((c) => c.cardio === exercice)
  const [duree, setDuree] = useState(pose?.minutes ?? MINUTES_DEPART)
  const jours = joursDe(prog, { cardio: exercice })
  const poser = (l: number[], m = duree) => changer(poserCardio(prog, exercice, m, l, Date.now()))
  return (
    <Feuille titre={nomCardio(e.nom)} action={<Favori e={e} d={d} changerPerso={changerPerso} />}
      renommer={(x) => renommer(e.id, x)} origine={nomCardio(nomDOrigine(e.id) ?? '') || undefined} fermer="programme" pied={!d.encours && <button className="principal" onClick={() => demarrer(seanceCardio(exercice, duree, cat))}><Icone n="jouer" />Commencer</button>}>
      <div className="groupe">
        <Compteur nom={pose ? 'Durée pour tous les jours' : 'Durée'} texte={`${duree}\u00a0min`} valeur={duree} min={CARDIO_MINUTES.min} max={CARDIO_MINUTES.max} pas={CARDIO_MINUTES.pas} changer={(m) => { setDuree(m); if (pose) poser(jours, m) }} />
      </div>
      <ChaqueSemaine prog={prog} quoi={{ cardio: exercice, minutes: duree }} basculer={(j) => poser(jours.includes(j) ? jours.filter((x) => x !== j) : [...jours, j])} />
      <div className="deux">
        <button className="secondaire" aria-pressed={jours.length === 7} onClick={() => poser([0, 1, 2, 3, 4, 5, 6])}>Tous les jours</button>
        <button className="secondaire danger" disabled={!pose} onClick={() => { changer(enleverCardio(prog, exercice, Date.now()), `${nomCardio(e.nom)} enlevé.`); retour('programme') }}><Icone n="poubelle" />Enlever</button>
      </div>
    </Feuille>
  )
}

/** Un mois en semaines entières : les jours où quelque chose est fait, et ceux où quelque chose est prévu. */
export type MoisDe = (annee: number, mois: number) => { t: number; dansLeMois: boolean; faites: unknown[]; prevues: unknown[]; marques?: { n: Trace; fait: boolean }[] }[]
const moisDe = (prog: Contexte['prog'], d: Contexte['d']): MoisDe => (annee, m) => mois(prog, d.historique, annee, m, Date.now())
export function Calendrier({ mois, depart, choisi, bloque, toucher }: { mois: MoisDe; depart: number; choisi?: number; bloque?: (jour: number) => boolean; toucher: (jour: number) => void }) {
  const t = Date.now(), ce = new Date(depart)
  const [ecart, setEcart] = useChoix('mois', ce.getFullYear() * 12 + ce.getMonth())
  const premier = new Date(Math.floor(ecart / 12), ecart % 12, 1)
  const l = mois(premier.getFullYear(), premier.getMonth())
  const titre = majuscule(premier.toLocaleDateString('fr-CH', { month: 'long', year: 'numeric' })), balayer = useBalayer((s) => setEcart(ecart + s))
  return (
    <>
      <div className="mois-nav"><Rond n="retour" nom="Mois d’avant" onClick={() => setEcart(ecart - 1)} /><h2 aria-live="polite">{titre}</h2><Rond n="droite" nom="Mois d’après" onClick={() => setEcart(ecart + 1)} /></div>
      <div className="calendrier" role="group" aria-label={titre} {...balayer}>
        {JOURS_SEMAINE.map((x, i) => <span key={x} aria-hidden="true">{court(i)}</span>)}
        {l.map((x) => (
          <button key={x.t} className={x.dansLeMois ? '' : 'dehors'} aria-pressed={choisi === undefined ? undefined : x.t === choisi} aria-current={x.t === debutJour(t) ? 'date' : undefined} disabled={bloque?.(x.t)}
            aria-label={`${texteDate(x.t)}${x.faites.length ? ', fait' : ''}${x.prevues.length ? ', prévu' : ''}`} onClick={() => toucher(x.t)}>
            {new Date(x.t).getDate()}
            {x.marques ? <span className="marques-mois">{x.marques.map(({ n, fait }) => <span key={n} className={fait ? 'termine' : ''}><Icone n={n} /></span>)}</span> : <i className={x.faites.length ? 'fait' : x.prevues.length ? 'prevu' : ''} />}
          </button>
        ))}
      </div>
      <p className="legende"><span><i className="fait" />fait</span><span><i className="prevu" />prévu</span></p>
    </>
  )
}

/** Les réalisations sont déjà communes aux deux calendriers. Seules les prévisions se réunissent. */
export function MoisCommun({ d, depart, toucher }: { d: Contexte['d']; depart: number; toucher: (j: number) => void }) {
  const [filtre, choisir] = useChoix<'tout' | 'salle' | 'sport'>('calendrier', 'tout')
  const mixte = !!d.programme && !!(d.sport.principal || d.sport.plan.length || d.sport.dates?.length || d.historique.some((f) => f.sport))
  const afficher: MoisDe = (annee, m) => {
    const sports = moisSport(d.sport, d.historique, annee, m)
    return mois(d.programme, d.historique, annee, m, Date.now()).map((j, i) => {
      const faites = j.faites.filter((f) => filtre === 'tout' || !!f.sport === (filtre === 'sport'))
      const salle = filtre === 'sport' ? [] : j.prevues
      const sport = filtre === 'salle' ? [] : sports[i].prevues
      const marques: { n: Trace; fait: boolean }[] = []
      const force = faites.some((f) => !f.sport), activite = faites.find((f) => f.sport)?.sport
      if (force || salle.length) marques.push({ n: 'haltere', fait: force })
      if (activite || sport.length) marques.push({ n: activite?.quoi ?? sport[0].sport.quoi, fait: !!activite })
      return { ...j, faites, prevues: [...salle, ...sport], marques: mixte ? marques : undefined }
    })
  }
  return <>
    {mixte && <Segments nom="Afficher sur le mois" choix={[['tout', 'Tout'], ['salle', 'Salle'], ['sport', 'Sport']]} valeur={filtre} choisir={choisir} />}
    <Calendrier mois={afficher} depart={depart} toucher={toucher} />
  </>
}

/** Les prévisions de l'autre mode restent consultables sans changer de programme. */
export function sallePrevue(d: Contexte['d'], jour: number) {
  const p = d.programme
  if (!p) return []
  const cat = catalogue(d.perso)
  return etatSemaine(p, d.historique, Date.now(), jour)
    .filter(({ c, etat }) => c.t === jour && (etat === 'aujourdhui' || etat === 'prevu'))
    .map(({ c }) => ({ id: c.id, nom: nomCase(c, p, cat) }))
}

/** Le mois. Toucher un jour ouvre le même panneau que dans la semaine. */
export const LeMois = ({ suite, ...c }: Contexte & { suite: string[] }) => {
  const date = lireDate(suite[0]), base = 'salle/mois'
  return (
    <>
      <Ecran titre="Mois" classe="mois-commun" retour="salle"><MoisCommun d={c.d} depart={date ? jourDe(date) : Date.now()} toucher={(j) => aller(`${base}/${enDate(j)}`)} /></Ecran>
      {date && <UnJour key={date} {...c} suite={suite.slice(1)} base={base} ici={`${base}/${date}`} date={date} />}
    </>
  )
}
