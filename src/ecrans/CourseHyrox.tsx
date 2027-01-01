import { useEffect, useMemo, useRef, useState } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { gains, REFUS } from '../donnees/boutique'
import {
  alertesCourse, comparables, complete, ETAPES, etapeAvant, etapeFinie, meilleure, poidsEtape, tempsDe, tempsEtapes, terminerCourse, texteEcart, texteTemps, totalAteliers, totalCourse, totalDe,
} from '../donnees/course'
import { texteTouche } from '../donnees/genes'
import { DIVISIONS, QUI, texteKg, versionMaison } from '../donnees/hyrox'
import { texteQuantite } from '../donnees/programme'
import type { Course, EnCours, ExerciceFait, SeanceFaite } from '../donnees/seance'
import { joursPrevus } from '../donnees/semaine'
import { nouveaux, type ButAtteint } from '../donnees/trophees'
import { aller, enArriere, remplacerPar } from '../navigation'
import { bipsRepos, programmer, reveillerSon, taire } from '../sons'
import { Case, Ecran, Feuille, Icone, Ligne } from './Cadre'
import { Dessin } from './Dessin'
import type { Contexte } from './Programme'
import { Ressentis, useEcranAllume } from './Seance'
import { Medaille } from './Trophees'

type Quoi = Pick<ExerciceFait, 'exercice' | 'unite'> & { nombre: number; poids: number | null }
/** 1 km, 50 m, 100 fois, 1 min 30 */
const quantite = (x: Quoi) => (x.exercice === 'course' ? '1\u00a0km' : texteQuantite(x.nombre, x.nombre, x.unite) + (x.unite === 'rep' ? '\u00a0fois' : ''))
const detail = (x: Quoi) => quantite(x) + (x.poids !== null ? ` à ${texteKg(x.exercice, x.poids)}` : '')

/** Avant de partir. */
export function LancerCourse({ prog, profil, cat, d, lancerCourse }: Contexte) {
  const h = prog.hyrox!
  const c: Course = { qui: h.qui, division: h.division, maison: versionMaison(profil, cat) }
  const l = comparables(c, d.historique), m = meilleure(l)
  const alertes = alertesCourse(h, profil, cat, d.genes)
  const evitees = alertes.reduce((n, x) => n + (x.touche.evite ? x.etapes.length : 0), 0)
  const [lu, confirmer] = useState('')
  const cle = JSON.stringify([c, alertes]), confirme = lu === cle
  return (
    <Feuille titre="Course complète" bouton="Fermer" fermer="programme" pied={!d.encours && <button className="principal" disabled={evitees > 0 && !confirme} onClick={() => lancerCourse(h)}><Icone n="jouer" />Commencer</button>}>
      <p className="legende-mode">1 km, un atelier, huit fois. Le chrono ne s’arrête pas.</p>
      {alertes.length > 0 && <>
        <p className="attention" role="alert">{evitees > 0 && <b>{evitees} sur {ETAPES} à éviter. </b>}La {c.maison ? 'version maison avec remplacements' : 'course au format officiel'} conserve les 16 étapes. Pour adapter les exercices, choisis un entraînement.</p>
        <ul className="liste">
          {alertes.map((a) => <li key={a.etapes[0]}><span className="ligne">
            <span className="deux-lignes"><b>{a.nom}{a.etapes.length > 1 && ` × ${a.etapes.length}`}</b>
              <small>{a.remplace && `À la place de ${a.remplace}. `}{texteTouche(a.touche)}</small>
            </span>
          </span></li>)}
        </ul>
        {evitees > 0 && <button type="button" role="checkbox" aria-checked={confirme} className="ligne accord" onClick={() => confirmer(confirme ? '' : cle)}>
          <Case oui={confirme} /><span className="nom-ligne">J’ai vérifié les étapes à éviter</span>
        </button>}
      </>}
      <ul className="liste">
        <li><span className="ligne"><span>Catégorie</span><em>{QUI[c.qui]} {DIVISIONS[c.division]}{c.maison ? ', maison' : ''}</em></span></li>
        {m && <Ligne nom="Meilleur temps" valeur={texteTemps(totalDe(m))} vers={`progres/seance/${m.id}`} />}
        {l[0] && l[0] !== m && <Ligne nom="Dernière fois" valeur={texteTemps(totalDe(l[0]))} vers={`progres/seance/${l[0].id}`} />}
      </ul>
    </Feuille>
  )
}

/** Seul le chiffre affiché change chaque seconde. Repartir de l'heure réelle
 * à chaque réveil, même après une longue mise en veille. */
function Chrono({ debut, decompte = false }: { debut: number; decompte?: boolean }) {
  const [t, afficher] = useState(Date.now)
  useEffect(() => {
    let minuterie: ReturnType<typeof setTimeout>
    const tic = () => {
      const m = Date.now()
      afficher(m)
      const reste = debut - m
      minuterie = setTimeout(tic, ((reste % 1000) + 1000) % 1000 || 1000)
    }
    tic()
    return () => clearTimeout(minuterie)
  }, [debut])
  return decompte ? Math.max(0, Math.ceil((debut - t) / 1000)) : texteTemps(t - debut)
}

/** Pendant la course : quoi faire, le temps, un seul gros bouton. menu : le panneau est ouvert. */
export function CourseEnCours({ e, d, menu, enregistrer, probleme }: { e: EnCours; d: Donnees; menu: boolean; enregistrer: (x: Ecriture) => Promise<void>; probleme: string }) {
  const [parti, partir] = useState(() => Date.now() >= e.debut)
  const [sur, setSur] = useState(false)
  const dernier = useRef(0)
  const h = d.historique
  useEcranAllume(true)
  // les bips du départ ; si le son se réveille plus tard, il ne reste que ceux à venir
  const depart = e.debut
  useEffect(() => {
    const reste = depart - Date.now()
    if (reste <= 0) { partir(true); return }
    programmer(bipsRepos(reste / 1000))
    const attente = setTimeout(() => partir(true), reste)
    return () => { clearTimeout(attente); taire() }
  }, [depart])
  const reference = useMemo(() => {
    const avant = comparables(e.course!, h, depart)[0]
    return avant ? tempsDe(avant) : null
  }, [e.course, h, depart])

  const finir = async (x: EnCours) => {
    const prevus = d.profil && joursPrevus(d.programme, d.profil, Date.now())
    const f = terminerCourse(x, prevus?.jours)
    try {
      await enregistrer(f ? { encours: null, seances: [f] } : { encours: null })
      remplacerPar(f ? `seance/fin/${f.id}` : 'programme')
    } catch { /* le message est affiché, la course reste ouverte */ }
  }
  const supprimer = () => { enregistrer({ encours: null }).then(() => enArriere('programme'), () => {}) }

  if (!parti) {
    return (
      <div className="seance depart" onPointerDown={() => void reveillerSon()}>
        <div className="milieu"><h1>Prêt ?</h1><p className="geant" role="timer"><Chrono debut={e.debut} decompte /></p><p className="serie">D’abord : course, 1 km</p></div>
        <button className="invite" onClick={supprimer}>Annuler</button>
      </div>
    )
  }

  const l = e.lignes[e.i]
  if (!l) return null
  const suivante = e.lignes[e.i + 1]
  const temps = tempsEtapes(e.debut, e.lignes.map((x) => ({ series: x.faites })))
  const cumul = (x: number[]) => x.slice(0, e.i).reduce((n, y) => n + y, 0)
  const ecart = reference && e.i > 0 ? cumul(temps) - cumul(reference) : null
  const quoi: Quoi = { exercice: l.exercice, unite: l.unite, nombre: l.min, poids: poidsEtape(l, h) }
  const [chiffre, unite] = quantite(quoi).split('\u00a0')

  const suite = () => {
    // deux touchers trop proches : une étape ne dure jamais si peu
    const m = Date.now()
    if (m - dernier.current < 1500) return
    dernier.current = m
    navigator.vibrate?.(120)
    const x = etapeFinie(e, h, m)
    if (x.i >= x.lignes.length) void finir(x)
    else enregistrer({ encours: x }).catch(() => {})
  }
  return (
    <>
      <div className="seance effort en-course">
        {probleme && <p role="alert" className="erreur bandeau">{probleme}</p>}
        <header>
          <button className="rond" aria-label="Options de la course" onClick={() => { setSur(false); aller('seance/plus') }}><Icone n="points" /></button>
          <span className="etapes" role="img" aria-label={`Étape ${e.i + 1} sur ${ETAPES}`}>{e.lignes.map((z, i) => <i key={z.id} className={i < e.i ? 'fini' : i === e.i ? 'ici' : ''} />)}</span>
          <span className="compte">{e.i + 1}/{ETAPES}</span>
        </header>
        <div className="milieu">
          <Dessin id={l.exercice} taille="grand" />
          <h1>{l.nom}</h1>
          <p className="geant">{chiffre}<small> {unite}{quoi.poids !== null && ` à ${texteKg(l.exercice, quoi.poids)}`}</small></p>
        </div>
        {/* le bouton reste le dernier : il ne bouge jamais d'une étape à l'autre */}
        <p className="avant">{suivante ? <>Ensuite : <b>{suivante.nom}, {quantite({ ...suivante, nombre: suivante.min, poids: null })}</b></> : 'Dernière étape'}</p>
        <div className="chrono">
          <span><small>Total</small><b role="timer"><Chrono debut={e.debut} /></b>{ecart !== null && <em>{Math.abs(ecart) < 1000 ? 'comme avant' : `${texteTemps(Math.abs(ecart))} ${ecart < 0 ? 'd’avance' : 'de retard'}`}</em>}</span>
          <span><small>Étape</small><b><Chrono key={e.i} debut={e.debut + cumul(temps)} /></b>{reference && <em>avant : {texteTemps(reference[e.i])}</em>}</span>
        </div>
        <button className="principal" onClick={suite}>{suivante ? 'Étape finie' : 'Arrivée'}</button>
      </div>
      {menu && (
        <Feuille titre="Course complète" fermer="seance">
          {e.i > 0 && <ul className="liste"><Ligne nom="Revenir à l’étape d’avant" onClick={() => { enregistrer({ encours: etapeAvant(e) }).catch(() => {}); enArriere('seance') }} /></ul>}
          {!sur ? <ul className="liste"><Ligne nom="Arrêter la course" ton="danger" onClick={() => setSur(true)} /></ul> : (
            <>
              <p className="attention">Arrêter à l’étape {e.i + 1} ? Le chrono ne pourra pas repartir.</p>
              <div className="deux">
                {e.i > 0 && <button className="secondaire" onClick={() => void finir(e)}>Garder mes temps</button>}
                <button className="principal rouge" onClick={supprimer}>Supprimer</button>
              </div>
            </>
          )}
        </Feuille>
      )}
    </>
  )
}

/** Le total, puis chaque étape, comparés à la course pareille d'avant. */
export function TempsCourse({ f, historique }: { f: SeanceFaite; historique: SeanceFaite[] }) {
  const temps = tempsDe(f)
  const avant = comparables(f.course!, historique, f.debut)[0]
  const ref = avant ? tempsDe(avant) : null
  const diff = (a: number, b: number) => (Math.abs(a - b) < 1000 ? <small>=</small> : <small className={a < b ? 'mieux' : 'moins-bien'}>{texteEcart(a - b)}</small>)
  return (
    <>
      <div className="chiffres">
        <span><b>{texteTemps(totalCourse(temps))}</b>à pied</span>
        <span><b>{texteTemps(totalAteliers(temps))}</b>ateliers</span>
        <span><b>{texteTemps(totalCourse(temps) / Math.ceil(temps.length / 2))}</b>par km</span>
      </div>
      <h2>{ref ? 'Par étape, et l’écart avec la fois d’avant' : 'Par étape'}</h2>
      <ol className="liste defile">
        {f.exercices.map((x, i) => (
          <li key={i}>
            <span className="ligne">
              <Dessin id={x.exercice} />
              <span className="deux-lignes"><b>{x.exercice === 'course' ? `Course ${i / 2 + 1}` : x.nom}</b><small>{detail({ ...x, nombre: x.series[0].nombre, poids: x.series[0].poids })}</small></span>
              <span className="temps"><b>{texteTemps(temps[i])}</b>{ref && diff(temps[i], ref[i])}</span>
            </span>
          </li>
        ))}
      </ol>
    </>
  )
}

/** L'arrivée : le temps d'abord. */
export function FinCourse({ f, historique, buts, enregistrer }: { f: SeanceFaite; historique: SeanceFaite[]; buts: ButAtteint[]; enregistrer: (x: Ecriture) => Promise<void> }) {
  const g = gains(historique).get(f.id)!
  const finie = complete(f)
  const l = comparables(f.course!, historique, f.debut), m = meilleure(l)
  const ecart = m ? totalDe(f) - totalDe(m) : null
  const gagnes = nouveaux(f, historique, buts)
  return (
    <Ecran fixe titre={f.nom} classe="fin" pied={<button className="principal" onClick={() => remplacerPar('salle')}>Fermer</button>}>
      <div className="bravo">
        <span><Icone n={finie ? 'coupe' : 'fait'} /></span>
        <b className="temps-final">{texteTemps(totalDe(f))}</b>
        <small>{!finie ? `Arrêtée après ${f.exercices.length} étape${f.exercices.length > 1 ? 's' : ''}` : ecart === null ? 'Ta première course' : ecart < 0 ? `Meilleur temps, ${texteTemps(-ecart)} de mieux` : `Meilleur temps\u00a0: ${texteTemps(totalDe(m!))}`}</small>
        <small>{g.total ? `+${g.total} points` : g.refus && REFUS[g.refus]}</small>
      </div>
      {gagnes.length > 0 && <ul className="mur">{gagnes.map((x) => <li key={x.id} className="gagne"><Medaille t={x} /><b>{x.nom}</b></li>)}</ul>}
      <h2>C’était comment ?</h2>
      <Ressentis f={f} changer={(x) => { enregistrer({ seances: [x] }).catch(() => {}) }} />
      <TempsCourse f={f} historique={historique} />
    </Ecran>
  )
}
