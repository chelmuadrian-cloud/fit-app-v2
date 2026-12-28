import { useState } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { bilan, bilanDu } from '../donnees/coach'
import { catalogue } from '../donnees/exercices'
import {
  corrigerSerie, dateCourte, enleverSerie, FORMULES, mesures, nomMesure, parDate, points, records, resumeSeance, suivis, texteDate, texteMesure, type Mesure, type Suivi,
} from '../donnees/progres'
import { estCardio, texteNombre, texteSeries, type SeanceFaite } from '../donnees/seance'
import { joursPrevus } from '../donnees/semaine'
import { CIBLES_MAX } from '../donnees/profil'
import { remplacerPar, retour } from '../navigation'
import { Ecran, Feuille, Icone, Ligne, Rond, Segments, Vide } from './Cadre'
import { Graphique } from './Graphique'
import { TempsCourse } from './CourseHyrox'
import { Dessin } from './Dessin'
import { MesObjectifs, Peser, UnObjectif } from './Objectifs'
import { MonPoids } from './Poids'
import { MinutesEtKm, Nombre, pasNombre, Ressentis, UNITES } from './Seance'

type Props = { d: Donnees; page: string[]; ecrire: (x: Ecriture, annulable?: { texte: string; refaire?: Ecriture }) => void; enregistrer: (x: Ecriture) => Promise<void> }
const VUES = [['progres', 'Objectifs'], ['progres/seances', 'Séances'], ['progres/exercices', 'Exercices']] as const

export function Progres(props: Props) {
  const { d, page, ecrire, enregistrer } = props
  const [nom, a, b, k] = page
  const liste = suivis(d.historique)
  const f = nom === 'seance' && d.historique.find((x) => x.id === a)
  if (f) {
    const [i, j] = (b === 'serie' ? k ?? '' : '').split('-').map(Number)
    return <><UneSeanceFaite key={f.id} {...props} f={f} />{!f.course && f.exercices[i]?.series[j] && <UneSerie key={k} {...props} f={f} i={i} k={j} />}</>
  }
  const s = nom === 'exercice' && liste.find((x) => x.id === a)
  if (s) return <UnExercice key={s.id} s={s} />
  if (nom === 'bilan' && d.historique.length) return <Bilan {...props} />
  if (nom === 'poids' && d.profil) return <MonPoids d={d} page={page.slice(1)} racine="progres/poids" retour="progres" ecrire={ecrire} />

  const vue = nom === 'seances' || nom === 'exercices' ? nom : 'objectifs'
  const rien = <Vide n="calendrier">Rien pour l’instant. Ta première séance s’affichera ici.</Vide>
  const plein = (d.profil?.cibles.length ?? 0) >= CIBLES_MAX
  return (
    <>
      <Ecran key={vue} titre="Progrès" action={vue === 'objectifs' && d.profil && !plein ? <Rond n="plus" nom="Nouvel objectif" vers="progres/objectif" ton="fort" /> : undefined}
        entete={<Segments nom="Affichage" valeur={vue === 'objectifs' ? 'progres' : `progres/${vue}`} choix={VUES} choisir={remplacerPar} />}>
        {bilanDu(d.historique, d.bilan, Date.now()) && <a className="rappel" href="#/progres/bilan"><b>Ton bilan de deux mois</b><Icone n="droite" /></a>}
        {vue === 'objectifs' && (d.profil ? <MesObjectifs d={d} /> : <Vide n="cible" action={<a className="principal" href="#/questions/1">Commencer</a>}>Crée d’abord ton profil.</Vide>)}
        {vue === 'seances' && (d.historique.length === 0 ? rien : (
          <ul className="liste">
            {parDate(d.historique).map((x) => <li key={x.id}><a className="ligne" href={`#/progres/seance/${x.id}`}><span className="deux-lignes"><b>{x.nom}</b><small>{dateCourte(x.debut)} · {resumeSeance(x)}</small></span><Icone n="droite" /></a></li>)}
          </ul>
        ))}
        {vue === 'exercices' && (d.historique.length === 0 ? rien : (
          <ul className="liste">
            {liste.map((x) => <li key={x.id}><a className="ligne" href={`#/progres/exercice/${x.id}`}><Dessin id={x.id} /><span className="deux-lignes"><b>{x.nom}</b><small>{texteSeries(x.seances[x.seances.length - 1].series, x.unite)}</small></span><Icone n="droite" /></a></li>)}
          </ul>
        ))}
      </Ecran>
      {nom === 'objectif' && d.profil && (a === undefined ? !plein : !!d.profil.cibles[Number(a)]) && <UnObjectif key={a} d={d} n={a === undefined ? undefined : Number(a)} enregistrer={enregistrer} />}
      {nom === 'pesee' && d.profil && <Peser d={d} ecrire={ecrire} />}
    </>
  )
}

function Bilan({ d, ecrire }: Props) {
  // figé à l'ouverture : répondre ne change pas les chiffres sous les yeux
  const [b] = useState(() => bilan(d.historique, d.bilan, Date.now()))
  const prevu = d.profil && joursPrevus(d.programme, d.profil).jours
  const repondre = (ou: string) => {
    ecrire({ bilan: Date.now() })
    remplacerPar(ou)
  }
  return (
    <Ecran titre="Bilan" retour="progres" pied={<button className="principal" onClick={() => repondre('programme')}>Je continue</button>}>
      <p className="petit-texte">Depuis le {texteDate(b.depuis)}</p>
      <div className="chiffres">
        <span><b>{b.seances}</b>séances</span>
        <span><b>{texteNombre(Math.round(b.parSemaine * 10) / 10)}</b>par semaine{prevu ? `, prévu ${prevu}` : ''}</span>
      </div>
      <h2>En progrès</h2>
      {b.avancees.length ? (
        <ul className="liste">{b.avancees.slice(0, 6).map((a) => <li key={a.suivi.id}><span className="ligne"><Dessin id={a.suivi.id} /><span className="nom-ligne">{a.suivi.nom}</span><em>{texteMesure(a.de, a.mesure, a.suivi)} → {texteMesure(a.a, a.mesure, a.suivi)}</em></span></li>)}</ul>
      ) : <p className="petit-texte">Rien de mesurable. Changer de programme peut relancer la progression.</p>}
      <ul className="liste">
        {d.programme && <Ligne nom="Ajuster mon programme" onClick={() => repondre(`programme/${d.programme!.id}`)} />}
        <Ligne nom="Changer d’objectif" onClick={() => repondre('moi/question/1')} />
      </ul>
    </Ecran>
  )
}

function UneSeanceFaite({ d, f, ecrire }: Props & { f: SeanceFaite }) {
  return (
    <Ecran titre={f.nom} retour="progres/seances" action={<Rond n="poubelle" nom="Supprimer" ton="danger" onClick={() => { ecrire({ supprimer: [f.id] }, { texte: `« ${f.nom} » supprimée.`, refaire: { seances: [f] } }); retour('progres/seances') }} />}>
      <p className="petit-texte">{texteDate(f.debut)} · {resumeSeance(f)}</p>
      <Ressentis f={f} changer={(x) => ecrire({ seances: [x] })} />
      {f.course ? <TempsCourse f={f} historique={d.historique} /> : f.exercices.map((e, i) => (
        <section key={i}>
          <h2 className="avec-dessin"><Dessin id={e.exercice} taille="petit" />{e.nom}</h2>
          <ul className="liste">
            {e.series.map((s, k) => <Ligne key={k} nom={estCardio(f) ? 'Durée' : `Série ${k + 1}`} valeur={texteSeries([s], e.unite)} vers={`progres/seance/${f.id}/serie/${i}-${k}`} />)}
          </ul>
        </section>
      ))}
    </Ecran>
  )
}

function UneSerie({ d, f, i, k, ecrire }: Props & { f: SeanceFaite; i: number; k: number }) {
  const e = f.exercices[i], s = e.series[k], base = `progres/seance/${f.id}`
  const charge = s.poids !== null || (catalogue(d.perso).get(e.exercice)?.charge ?? true)
  return (
    <Feuille titre={estCardio(f) ? e.nom : `${e.nom}, série ${k + 1}`} fermer={base}>
      {estCardio(f) ? <MinutesEtKm secondes={s.nombre} metres={s.distance} changer={(x) => ecrire({ seances: [corrigerSerie(f, i, k, x)] })} /> : (
        <>
          {charge && <Nombre nom="Poids" unite="kg" valeur={s.poids} pas={1} max={1000} vide changer={(poids) => ecrire({ seances: [corrigerSerie(f, i, k, { poids })] })} />}
          <Nombre nom="Nombre" unite={UNITES[e.unite]} valeur={s.nombre} pas={pasNombre(e.unite, s.nombre)} max={10_000} changer={(nombre) => nombre !== null && ecrire({ seances: [corrigerSerie(f, i, k, { nombre })] })} />
        </>
      )}
      <button className="secondaire danger" onClick={() => {
        const x = enleverSerie(f, i, k)
        if (x) ecrire({ seances: [x] }, { texte: 'Série enlevée.', refaire: { seances: [f] } })
        else ecrire({ supprimer: [f.id] }, { texte: 'Séance supprimée.', refaire: { seances: [f] } })
        retour(x ? base : 'progres/seances')
      }}><Icone n="poubelle" />Enlever</button>
    </Feuille>
  )
}

function UnExercice({ s }: { s: Suivi }) {
  const choix = mesures(s)
  const [m, setM] = useState<Mesure>(choix[0])
  const p = points(s, m)
  return (
    <Ecran titre={s.nom} retour="progres/exercices" entete={choix.length > 1 && <Segments nom="Mesure" valeur={m} choix={choix.map((x) => [x, nomMesure(x, s)] as const)} choisir={setM} />}>
      <section className="carte">
        {p.length > 0 ? <Graphique key={m} p={p} m={m} s={s} /> : <p>Note un poids pendant ta prochaine séance.</p>}
        <p className="petit-texte">{FORMULES[m](s)}</p>
      </section>
      <h2>Records</h2>
      <ul className="liste">{records(s).map((r) => <li key={r.nom}><span className="ligne"><span className="deux-lignes"><b>{r.nom}</b><small>{dateCourte(r.le)}</small></span><em>{r.valeur}</em></span></li>)}</ul>
      <h2>Séances</h2>
      <ul className="liste">{[...s.seances].reverse().map((x) => <Ligne key={x.seance} nom={dateCourte(x.le)} valeur={texteSeries(x.series, s.unite)} vers={`progres/seance/${x.seance}`} />)}</ul>
    </Ecran>
  )
}
