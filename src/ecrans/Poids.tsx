import { useState, type PointerEvent } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { POIDS } from '../donnees/objectifs'
import { corrigerPesee, enleverPesee, evolution, periode, pointsPoids, texteEvolution, VUES_POIDS, type Periode, type PointPoids, type VuePoids } from '../donnees/poids'
import { dateCourte } from '../donnees/progres'
import { texteNombre } from '../donnees/seance'
import { aller, retour as revenir } from '../navigation'
import { Ecran, Feuille, Icone, Ligne, Segments, Vide } from './Cadre'
import { graduations, useHauteur } from './Graphique'
import { Peser } from './Objectifs'
import { Nombre } from './Nombre'

const kilos = (n: number) => `${texteNombre(n)}\u00a0kg`
const VUES = Object.entries(VUES_POIDS) as [VuePoids, string][]

/** La courbe est accessible depuis Mon entraînement et depuis les objectifs. */
export function MonPoids({ d, page, racine, retour, apresPesee, ecrire }: { d: Donnees; page: string[]; racine: string; retour: string; apresPesee?: string; ecrire: (x: Ecriture, a?: { texte: string; refaire?: Ecriture }) => void }) {
  const [vue, setVue] = useState<VuePoids>('mois')
  const [recul, setRecul] = useState(0)
  const l = d.pesees, t = Date.now()
  const p = periode(vue, t, recul), points = pointsPoids(l, vue, p), change = evolution(l, p)
  const cibles = d.profil!.cibles, i = cibles.findIndex((c) => c.quoi === 'poids')
  const choisie = page[0] === 'jour' && l.find((x) => String(x.le) === page[1])
  const liste = l.filter((x) => x.le >= p.debut && x.le < p.fin).reverse()
  return (
    <>
      <Ecran titre="Poids" retour={retour} classe="compact" fixe pied={<button className="principal" onClick={() => aller(`${racine}/noter`)}><Icone n="plus" />Me peser</button>}
        entete={<Segments nom="Période" valeur={vue} choix={VUES} choisir={(x) => { setVue(x); setRecul(0) }} />}>
        {!l.length ? <Vide n="cible">Ta première pesée s’affichera ici.</Vide> : (
          <>
            <section className={`carte ${points.length ? 'a-courbe' : ''}`}>
              <div className="mois-nav">
                <button className="rond" aria-label="Période d’avant" disabled={l[0].le >= p.debut} onClick={() => setRecul(recul + 1)}><Icone n="retour" /></button>
                <h2>{p.titre}</h2>
                <button className="rond" aria-label="Période d’après" disabled={recul === 0} onClick={() => setRecul(recul - 1)}><Icone n="droite" /></button>
              </div>
              {points.length ? <Courbe key={`${vue}${recul}`} l={points} p={p} vue={vue} change={change} but={i < 0 ? null : cibles[i].valeur} /> : <p className="petit-texte">Aucune pesée.</p>}
              {vue === 'annee' && points.length > 0 && <p className="petit-texte">Un point = la moyenne des pesées du mois.</p>}
            </section>
            <ul className="liste">
              <Ligne nom="Objectif" valeur={i < 0 ? 'Aucun' : kilos(cibles[i].valeur)} vers={i < 0 ? 'progres/objectif' : `progres/objectif/${i}`} />
              {liste.length > 0 && <Ligne nom="Corriger une pesée" valeur={String(liste.length)} vers={`${racine}/pesees`} />}
            </ul>
          </>
        )}
      </Ecran>
      {page[0] === 'pesees' && liste.length > 0 && <Feuille titre={p.titre} fermer={racine}><ul className="liste">{liste.map((x) => <Ligne key={x.le} nom={dateCourte(x.le)} valeur={kilos(x.kg)} vers={`${racine}/jour/${x.le}`} />)}</ul></Feuille>}
      {page[0] === 'noter' && <Peser d={d} fermer={racine} valider={apresPesee} ecrire={ecrire} />}
      {choisie && (
        <Feuille key={choisie.le} titre={dateCourte(choisie.le)} fermer={racine}>
          <Nombre nom="Poids" unite="kg" valeur={choisie.kg} pas={0.5} min={POIDS.min} max={POIDS.max} changer={(kg) => kg !== null && ecrire({ pesees: corrigerPesee(l, choisie.le, kg) })} />
          <button className="secondaire danger" onClick={() => { ecrire({ pesees: enleverPesee(l, choisie.le) }, { texte: 'Pesée enlevée.', refaire: { pesees: l } }); revenir(racine) }}><Icone n="poubelle" />Enlever</button>
        </Feuille>
      )}
    </>
  )
}

const L = 340, G = 40, D = 12, HAUT = 14, BAS = 28

/** La courbe d'une période. Toucher un point donne sa valeur ; sinon on lit la dernière, et le chemin fait. */
function Courbe({ l, p, vue, change, but }: { l: PointPoids[]; p: Periode; vue: VuePoids; change: number | null; but: number | null }) {
  const [choisi, setChoisi] = useState<number | null>(null)
  const [boite, H] = useHauteur(L)
  const i = choisi ?? l.length - 1
  const v = l.map((x) => x.kg), bas = Math.min(...v), haut = Math.max(...v)
  // un objectif trop loin écraserait la courbe : il ne s'affiche que s'il tient dans la même échelle
  const proche = but !== null && but >= bas - 5 && but <= haut + 5
  const bornes = [Math.min(bas, proche ? but : bas), Math.max(haut, proche ? but : haut)]
  // au moins 2 kg de haut : 200 g de variation ne doivent pas ressembler à une montagne
  const marge = Math.max(0, 2 - (bornes[1] - bornes[0])) / 2
  const g = graduations(bornes[0] - marge, bornes[1] + marge)
  const x = (t: number) => G + 8 + ((t - p.debut) / (p.fin - p.debut)) * (L - G - D - 16)
  const y = (n: number) => HAUT + (1 - (n - g[0]) / (g[g.length - 1] - g[0])) * (H - HAUT - BAS)
  const viser = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), vx = ((e.clientX - r.left) / r.width) * L
    setChoisi(l.reduce((a, q, k) => (Math.abs(x(q.le) - vx) < Math.abs(x(l[a].le) - vx) ? k : a), 0))
  }
  const quand = (q: PointPoids) => (vue === 'annee' ? new Date(q.le).toLocaleDateString('fr-CH', { month: 'long' }) : dateCourte(q.le))
  return (
    <figure className="graphique">
      <figcaption aria-live="polite"><b>{kilos(l[i].kg)}</b><span className="note">{choisi === null && change !== null ? texteEvolution(change) : quand(l[i])}</span></figcaption>
      <div className="trace" ref={boite}><svg viewBox={`0 0 ${L} ${H}`} role="img" tabIndex={0} aria-label={`${l.length} points, de ${kilos(l[0].kg)} à ${kilos(l[l.length - 1].kg)}`}
        onPointerDown={viser} onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && viser(e)}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') setChoisi(Math.max(0, i - 1)); if (e.key === 'ArrowRight') setChoisi(Math.min(l.length - 1, i + 1)) }}>
        {g.map((n) => (
          <g key={n}>
            <line x1={G} x2={L - D} y1={y(n)} y2={y(n)} className="grille-fine" />
            <text x={G - 8} y={y(n) + 4} textAnchor="end">{texteNombre(n)}</text>
          </g>
        ))}
        {p.reperes.map((r, k) => <text key={k} x={x(r.t)} y={H - 6} textAnchor="middle">{r.texte}</text>)}
        {proche && <><line x1={G} x2={L - D} y1={y(but)} y2={y(but)} className="ligne-but" /><text x={L - D} y={y(but) - 5} textAnchor="end" className="texte-but">Objectif</text></>}
        {choisi !== null && <line x1={x(l[i].le)} x2={x(l[i].le)} y1={HAUT} y2={H - BAS} className="repere" />}
        {l.length > 1 && <polyline points={l.map((q) => `${x(q.le)},${y(q.kg)}`).join(' ')} className="courbe" />}
        {l.map((q) => <circle key={q.le} cx={x(q.le)} cy={y(q.kg)} r="4" className="point" />)}
        <circle cx={x(l[i].le)} cy={y(l[i].kg)} r="7" className="point choisi" />
      </svg></div>
    </figure>
  )
}
