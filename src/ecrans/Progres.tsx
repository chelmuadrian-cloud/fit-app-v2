import { useMemo, useState } from 'react'
import { chargesARevoir, type Donnees, type Ecriture } from '../donnees/base'
import { POIDS_MAX } from '../donnees/charges'
import { bilan, bilanDu } from '../donnees/coach'
import { catalogue } from '../donnees/exercices'
import {
  annoterSeance, corrigerSerie, enleverPalier, dateCourte, enleverSerie, FORMULES, mesures, nomMesure, parDate, points, records, resumeSeance, suivis, texteDate, texteMesure, type Mesure, type Suivi,
} from '../donnees/progres'
import { resteAViser } from '../donnees/objectifs'
import { dureeSeance, estCardio, paliers, texteCote, texteDuree, texteKilos, texteNombre, texteSeries, type ExerciceFait, type SeanceFaite } from '../donnees/seance'
import { joursPrevus } from '../donnees/semaine'
import { ESSAI } from '../identite'
import { ongletProgres, origineSeance, provenance, remplacerPar, retour } from '../navigation'
import { AnalyseIA } from './AnalyseIA'
import { ChoixDifficulte, Etoiles, FeuilleNote } from './Avis'
import { useChoix, defile, Ecran, Feuille, Icone, Ligne, Rond, Segments, Vide } from './Cadre'
import { Graphique } from './Graphique'
import { TempsCourse } from './CourseHyrox'
import { Dessin } from './Dessin'
import { MesObjectifs, ONGLET_OBJECTIFS, UnObjectif } from './Objectifs'
import { MonPoids } from './Poids'
import { HeuresDeSport, UneSeanceDeSport } from './Sport'
import { MinutesEtKm, Nombre, PAS_KG, pasNombre, UNITES } from './Nombre'
import { Ressentis } from './Seance'

type Props = { d: Donnees; page: string[]; ecrire: (x: Ecriture, annulable?: { texte: string; refaire?: Ecriture }) => void; enregistrer: (x: Ecriture) => Promise<void> }
const SEANCES = ['progres/seances', ESSAI ? 'Séances' : 'Historique'] as const
const EXERCICES = ['progres/exercices', 'Exercices'] as const
const OBJECTIFS = [ONGLET_OBJECTIFS, 'Objectifs'] as const
const VUES = ESSAI ? [SEANCES, EXERCICES, OBJECTIFS] : [OBJECTIFS, SEANCES, EXERCICES]
/** Avec « Mon sport », les heures d'abord ; les exercices restent là pour qui en a. */
const VUES_SPORT = [['progres', 'Heures'], SEANCES] as const

const PAR_PAGE = 30
const mois = new Intl.DateTimeFormat('fr-CH', { month: 'short' })

function resumeHistorique(f: SeanceFaite) {
  if (!ESSAI) return `${dateCourte(f.debut)} · ${resumeSeance(f)}`
  if (f.sport || f.course || estCardio(f)) return resumeSeance(f)
  const n = f.exercices.filter((e) => e.series.length).length
  return `${texteDuree(dureeSeance(f))} · ${n} exercice${n > 1 ? 's' : ''}`
}

function Historique({ historique }: Pick<Donnees, 'historique'>) {
  const [limite, montrer] = useChoix<number>('historique-limite', PAR_PAGE)
  const annee = new Date().getFullYear()
  return (
    <ul className={`liste ${defile(historique.length)}`}>
      {parDate(historique).slice(0, limite).map((x) => {
        const date = new Date(x.debut)
        return <li key={x.id}><a className="ligne" href={`#/progres/seance/${x.id}`}>
          {ESSAI && <time className="date-seance" dateTime={date.toISOString()} aria-label={texteDate(x.debut)}>
            <b>{date.getDate()}</b><small>{mois.format(date)}{date.getFullYear() !== annee && ` ${date.getFullYear()}`}</small>
          </time>}
          <span className="deux-lignes"><b>{x.nom}</b><small>{resumeHistorique(x)}</small></span><Icone n="droite" />
        </a></li>
      })}
      {limite < historique.length && <li><button className="ligne" onClick={() => montrer((n) => n + PAR_PAGE)}>Voir les séances précédentes</button></li>}
    </ul>
  )
}

function ExercicesSuivis({ liste, sportif }: { liste: Suivi[]; sportif: boolean }) {
  if (!liste.length) return <Vide n="haltere" action={!sportif && <a className="secondaire" href="#/programme">Programme</a>}>Tes exercices apparaîtront ici après ta première séance en salle.</Vide>
  return <>
    {ESSAI && <h2>Évolution par exercice</h2>}
    <ul className={`liste ${defile(liste.length)}`}>
      {liste.map((x) => {
        const derniere = x.seances[x.seances.length - 1]
        return <li key={x.id}><a className="ligne" href={`#/progres/exercice/${x.id}`}>
          <Dessin id={x.id} />
          <span className="deux-lignes"><b>{x.nom}</b><small>{ESSAI && 'Dernière fois · '}{texteSeries(derniere.series, x.unite, derniere.deux)}</small></span>
          <Icone n="droite" />
        </a></li>
      })}
    </ul>
  </>
}

export function Progres(props: Props) {
  const { d, page, ecrire, enregistrer } = props
  const [nom, a, b, k] = page
  const avecSuivi = nom === 'exercices' || nom === 'exercice'
  const liste = useMemo(() => avecSuivi ? suivis(d.historique) : [], [avecSuivi, d.historique])
  const f = nom === 'seance' && d.historique.find((x) => x.id === a)
  if (ESSAI && nom === 'ia' && d.profil) return <AnalyseIA d={d} />
  if (f && f.sport) return <UneSeanceDeSport key={f.id} d={d} f={f} ecrire={ecrire} />
  if (f) {
    const [i, j] = (b === 'serie' || b === 'exo' || b === 'note' ? k ?? '' : '').split('-').map(Number)
    return <><UneSeanceFaite key={f.id} {...props} f={f} />{!f.course && b === 'exo' && f.exercices[i] && <SesSeries key={`e${i}`} f={f} i={i} />}{!f.course && b === 'serie' && f.exercices[i]?.series[j] && <UneSerie key={k} {...props} f={f} i={i} k={j} />}{!f.course && b === 'note' && f.exercices[i] && <FeuilleNote key={`n${i}`} nom={f.exercices[i].nom} note={f.exercices[i].note} fermer={`progres/seance/${f.id}/${estCardio(f) ? `serie/${i}-0` : `exo/${i}`}`} changer={(x) => ecrire({ seances: [annoterSeance(f, i, x)] })} />}</>
  }
  const s = nom === 'exercice' && liste.find((x) => x.id === a)
  if (s) return <UnExercice key={s.id} s={s} toutes={b === 'seances'} />
  if (nom === 'bilan' && d.historique.length) return <Bilan {...props} />
  if (nom === 'poids' && d.profil) return <MonPoids d={d} page={page.slice(1)} racine="progres/poids" retour={ONGLET_OBJECTIFS} ecrire={ecrire} />

  const plein = !!d.profil && !resteAViser(d.profil.cibles)
  const sportif = !!d.profil && d.sport.mode === 'sport'
  const vue = ongletProgres(nom, sportif, ESSAI)
  const adresse = vue === 'heures' ? 'progres' : vue === 'objectifs' ? ONGLET_OBJECTIFS : `progres/${vue}`
  const avecExercices = sportif && (avecSuivi ? liste.length > 0 : d.historique.some((f) => f.exercices.some((e) => e.series.length)))
  const choix = sportif ? (avecExercices ? [...VUES_SPORT, EXERCICES] : VUES_SPORT) : VUES
  const action = ESSAI
    ? vue === 'seances' && d.profil && (!sportif || d.programme) && <a className="secondaire bilan-ia" href="#/progres/ia"><Icone n="etincelle" />Bilan IA</a>
    : vue === 'objectifs' && d.profil && !plein && <Rond n="plus" nom="Nouvel objectif" vers="progres/objectif" ton="fort" />
  return (
    <>
      <Ecran key={vue} fixe titre="Progrès" classe={ESSAI && vue !== 'heures' ? 'progres' : ''} retour={provenance() === 'programme' && vue === 'seances' && sportif ? 'programme' : undefined} action={action || undefined}
        entete={<Segments nom="Affichage" valeur={adresse} choix={choix} choisir={(x) => x !== adresse && remplacerPar(x)} />}>
        {!sportif && (!ESSAI || vue === 'seances') && bilanDu(d.historique, d.bilan, Date.now()) && <a className="rappel" href="#/progres/bilan"><b>Ton bilan de deux mois</b><Icone n="droite" /></a>}
        {vue === 'heures' && <HeuresDeSport d={d} />}
        {vue === 'objectifs' && (d.profil ? <MesObjectifs d={d} /> : <Vide n="cible" action={<a className="principal" href="#/questions/1">Commencer</a>}>Crée d’abord ton profil.</Vide>)}
        {vue === 'seances' && (d.historique.length ? <>
          {ESSAI && <h2>Historique des séances</h2>}
          <Historique historique={d.historique} />
        </> : <Vide n="calendrier">Rien pour l’instant. Ta première séance s’affichera ici.</Vide>)}
        {vue === 'exercices' && <ExercicesSuivis liste={liste} sportif={sportif} />}
      </Ecran>
      {nom === 'objectif' && d.profil && (a === undefined ? !plein : !!d.profil.cibles[Number(a)]) && <UnObjectif key={a} d={d} n={a === undefined ? undefined : Number(a)} enregistrer={enregistrer} />}
    </>
  )
}

function Bilan({ d, ecrire }: Props) {
  // figé à l'ouverture : répondre ne change pas les chiffres sous les yeux
  const [b] = useState(() => bilan(d.historique, d.bilan, Date.now()))
  const prevu = d.profil && joursPrevus(d.programme, d.profil, Date.now()).jours
  const resume = [
    b.stables && `${b.stables} stable${b.stables > 1 ? 's' : ''}`,
    b.baisses && `${b.baisses} en baisse`,
    b.incomparables && `${b.incomparables} sans comparaison`,
  ].filter(Boolean).join(' · ')
  const repondre = (ou: string) => {
    ecrire({ bilan: Date.now() })
    remplacerPar(ou)
  }
  return (
    <Ecran titre="Bilan" retour={provenance() === 'progres/seances' ? 'progres/seances' : 'progres'} classe="compact" pied={<button className="principal" onClick={() => repondre('programme')}>Je continue</button>}>
      <p className="petit-texte">Depuis le {texteDate(b.depuis)}</p>
      <div className="chiffres">
        <span><b>{b.seances}</b>séances</span>
        <span><b>{texteNombre(Math.round(b.parSemaine * 10) / 10)}</b>par semaine{prevu ? `, prévu ${prevu}` : ''}</span>
      </div>
      <h2>En progrès{b.avancees.length > 0 && ` · ${b.avancees.length}`}</h2>
      {b.avancees.length ? <>
        <p className="petit-texte">Première et dernière séance de chaque exercice sur la période.</p>
        <ul className="liste serree">{b.avancees.map(({ suivi, mesure, de, a, charge, deux }) => (
          <li key={suivi.id}><span className="ligne">
            <Dessin id={suivi.id} taille="petit" />
            <span className="deux-lignes"><b>{suivi.nom}</b><small>
              {charge && `À ${texteKilos(charge, deux)} · `}
              {mesure === 'effort' ? `Dernière série plus facile · ${de}\u00a0→\u00a0${a}\u00a0★`
                : mesure === 'poids' ? `${texteKilos(de, deux)} → ${texteKilos(a, deux)}`
                : `${texteMesure(de, mesure, suivi)} → ${texteMesure(a, mesure, suivi)}`}
            </small></span>
          </span></li>
        ))}</ul>
      </> : <p className="petit-texte">{b.stables + b.baisses ? 'Pas de hausse entre la première et la dernière séance.' : 'Il faut deux séances comparables du même exercice pour mesurer ton évolution.'}</p>}
      {!!resume && <p className="petit-texte">Autres exercices · {resume}</p>}
      <ul className="liste">
        {d.programme && <Ligne nom="Ajuster mon programme" onClick={() => repondre('programme')} />}
        <Ligne nom="Changer d’objectif" onClick={() => repondre('moi/question/1')} />
      </ul>
    </Ecran>
  )
}

function UneSeanceFaite({ d, f, ecrire }: Props & { f: SeanceFaite }) {
  return (
    <Ecran fixe titre={f.nom} retour={origineSeance('progres/seances')} action={<Rond n="poubelle" nom="Supprimer" ton="danger" onClick={() => { ecrire({ supprimer: [f.id] }, { texte: `« ${f.nom} » supprimée.`, refaire: { seances: [f] } }); retour(origineSeance('progres/seances', true)) }} />}>
      <p className="petit-texte">{texteDate(f.debut)} · {resumeSeance(f)}</p>
      {chargesARevoir(f)?.map(({ exercice, serie, kg }) => <a key={`${exercice}-${serie}`} className="rappel" href={`#/progres/seance/${f.id}/serie/${exercice}-${serie}`}>Poids à corriger · {f.exercices[exercice].nom}, série {serie + 1} ({texteNombre(kg)} kg hors limite)</a>)}
      <Ressentis f={f} changer={(x) => ecrire({ seances: [x] })} />
      {f.course ? <TempsCourse f={f} historique={d.historique} /> : (
        <ul className={`liste ${defile(f.exercices.length)} ${f.exercices.length > 6 ? 'serree' : ''}`}>
          {/* un cardio n'a qu'une série : on la corrige tout de suite */}
          {f.exercices.map((e, i) => <li key={i}><a className="ligne" href={`#/progres/seance/${f.id}/${estCardio(f) ? `serie/${i}-0` : `exo/${i}`}`}><Dessin id={e.exercice} /><span className="deux-lignes"><b>{e.nom}{e.note && <i className="a-note" role="img" aria-label="avec une note"><Icone n="note" /></i>}</b><small>{texteSeries(e.series, e.unite, e.deux)}{parCote(e)}</small></span><Icone n="droite" /></a></li>)}
        </ul>
      )}
    </Ecran>
  )
}

const parCote = (e: ExerciceFait) => (e.cote ? ` ${texteCote(e.cote)}` : '')

/** La note se lit ici, en entier. La toucher la change. */
const SaNote = ({ f, i }: { f: SeanceFaite; i: number }) => <ul className="liste"><Ligne tete={<Icone n="note" />} nom={f.exercices[i].note ?? 'Ajouter une note'} vers={`progres/seance/${f.id}/note/${i}`} ton="sa-note" /></ul>

function SesSeries({ f, i }: { f: SeanceFaite; i: number }) {
  const e = f.exercices[i]
  return (
    <Feuille titre={e.nom} fermer={`progres/seance/${f.id}`}>
      <ul className="liste">{e.series.map((s, k) => <Ligne key={k} nom={`Série ${k + 1}`} valeur={<><Etoiles n={s.difficulte} />{texteSeries([s], e.unite, e.deux)}{parCote(e)}</>} vers={`progres/seance/${f.id}/serie/${i}-${k}`} />)}</ul>
      {e.echauffement && <p className="petit-texte">Échauffement, à part{'\u00a0'}: {texteSeries(e.echauffement, e.unite, e.deux)}</p>}
      <SaNote f={f} i={i} />
    </Feuille>
  )
}

function UneSerie({ d, f, i, k, ecrire }: Props & { f: SeanceFaite; i: number; k: number }) {
  // un drop set : on choisit d'abord le palier
  const [vise, setB] = useState(0)
  const e = f.exercices[i], serie = e.series[k], tous = paliers(serie), b = Math.min(vise, tous.length - 1), s = { ...tous[b], distance: serie.distance, difficulte: serie.difficulte }, seance = `progres/seance/${f.id}`, base = estCardio(f) ? seance : `${seance}/exo/${i}`
  const charge = s.poids !== null || (catalogue(d.perso).get(e.exercice)?.charge ?? true)
  return (
    <Feuille titre={estCardio(f) ? e.nom : `${e.nom}, série ${k + 1}`} fermer={base}>
      {estCardio(f) ? <MinutesEtKm secondes={s.nombre} metres={s.distance} changer={(x) => ecrire({ seances: [corrigerSerie(f, i, k, x)] })} /> : (
        <>
          {tous.length > 1 && <Segments nom="Palier" valeur={String(b)} choix={tous.map((_, x) => [String(x), x ? `Baisse${tous.length > 2 ? ` ${x}` : ''}` : 'Série'] as const)} choisir={(x) => setB(Number(x))} />}
          {charge && <Nombre key={`p${b}`} nom="Poids" unite="kg" deux={e.deux} valeur={s.poids} pas={PAS_KG} max={POIDS_MAX} vide changer={(poids) => ecrire({ seances: [corrigerSerie(f, i, k, { poids }, b)] })} />}
          <Nombre key={`n${b}`} nom="Nombre" unite={UNITES[e.unite] + parCote(e)} valeur={s.nombre} pas={pasNombre(e.unite, s.nombre)} max={10_000} changer={(nombre) => nombre !== null && ecrire({ seances: [corrigerSerie(f, i, k, { nombre }, b)] })} />
        </>
      )}
      {!b && <ChoixDifficulte n={s.difficulte} changer={(difficulte) => ecrire({ seances: [corrigerSerie(f, i, k, { difficulte })] })} />}
      {estCardio(f) && <SaNote f={f} i={i} />}
      <button className="secondaire danger" onClick={() => {
        if (b) { ecrire({ seances: [enleverPalier(f, i, k, b)] }, { texte: 'Baisse enlevée.', refaire: { seances: [f] } }); return retour(seance) }
        const x = enleverSerie(f, i, k)
        if (x) ecrire({ seances: [x] }, { texte: 'Série enlevée.', refaire: { seances: [f] } })
        else ecrire({ supprimer: [f.id] }, { texte: 'Séance supprimée.', refaire: { seances: [f] } })
        // sur l'écran, sans panneau par-dessus : le bouton « Annuler » doit se voir
        retour(x ? seance : 'progres/seances')
      }}><Icone n="poubelle" />{b ? 'Enlever la baisse' : tous.length > 1 ? 'Enlever la série' : 'Enlever'}</button>
    </Feuille>
  )
}

function UnExercice({ s, toutes }: { s: Suivi; toutes: boolean }) {
  const choix = mesures(s)
  const [m, setM] = useChoix<Mesure>('mesure', choix[0])
  const p = points(s, m)
  const ici = `progres/exercice/${s.id}`
  return (
    <>
    <Ecran fixe titre={s.nom} retour="progres/exercices" classe="compact" entete={choix.length > 1 && <Segments nom="Mesure" valeur={m} choix={choix.map((x) => [x, nomMesure(x, s)] as const)} choisir={setM} />}>
      <section className={`carte ${p.length ? 'a-courbe' : ''}`}>
        {p.length > 0 ? <Graphique key={m} p={p} m={m} s={s} /> : <p>Note un poids pendant ta prochaine séance.</p>}
        <p className="petit-texte">{FORMULES[m](s)}</p>
      </section>
      <h2>Records</h2>
      <ul className="records defile">{records(s).map((r) => <li key={r.nom}><small>{r.nom}</small><b>{r.valeur}</b><small>{dateCourte(r.le)}</small></li>)}</ul>
      <ul className="liste"><Ligne nom="Séances" valeur={String(s.seances.length)} vers={`${ici}/seances`} /></ul>
    </Ecran>
    {toutes && <Feuille titre="Séances" fermer={ici}><ul className="liste">{[...s.seances].reverse().map((x) => <Ligne key={x.seance} nom={dateCourte(x.le)} valeur={texteSeries(x.series, s.unite, x.deux)} vers={`progres/seance/${x.seance}`} />)}</ul></Feuille>}
    </>
  )
}
