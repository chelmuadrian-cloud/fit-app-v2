import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { dateCourte, texteMesure, type Mesure, type Point, type Suivi } from '../donnees/progres'

const L = 340, G = 46, D = 14, HAUT = 14, BAS = 28

/** Échelle ronde : 3 à 5 lignes, sans partir forcément de zéro. */
export function graduations(min: number, max: number): number[] {
  const ecart = max - min || Math.max(1, max * 0.1)
  const brut = ecart / 3
  const p = 10 ** Math.floor(Math.log10(brut))
  const pas = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= brut)!
  const bas = Math.max(0, Math.floor((min - (max === min ? ecart / 2 : 0)) / pas) * pas)
  const r = [bas]
  while (r[r.length - 1] < max) r.push(Number((r[r.length - 1] + pas).toFixed(6)))
  return r
}

/** La hauteur du dessin suit la place que l'écran lui laisse. l : sa largeur en unités du dessin. */
export function useHauteur(l: number) {
  const boite = useRef<HTMLDivElement>(null)
  const [h, setH] = useState(170)
  useLayoutEffect(() => {
    const e = boite.current!
    const mesurer = () => { if (e.clientWidth && e.clientHeight) setH(Math.round((e.clientHeight / e.clientWidth) * l)) }
    const o = new ResizeObserver(mesurer)
    o.observe(e)
    mesurer()
    return () => o.disconnect()
  }, [l])
  return [boite, h] as const
}

export function Graphique({ p, m, s }: { p: Point[]; m: Mesure; s: Suivi }) {
  const [choisi, setChoisi] = useState<number | null>(null)
  const [boite, H] = useHauteur(L)
  const i = Math.min(choisi ?? p.length - 1, p.length - 1)
  const v = p.map((x) => x.valeur)
  // une longue durée se lit en minutes
  const u = s.unite === 's' && Math.max(...v) >= 120 ? 60 : 1
  const g = graduations(Math.min(...v) / u, Math.max(...v) / u).map((n) => n * u)
  const t0 = p[0].le, t1 = p[p.length - 1].le
  const x = (t: number) => (t1 === t0 ? (G + L - D) / 2 : G + 8 + ((t - t0) / (t1 - t0)) * (L - G - D - 16))
  const y = (n: number) => HAUT + (1 - (n - g[0]) / (g[g.length - 1] - g[0])) * (H - HAUT - BAS)
  const viser = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const vx = ((e.clientX - r.left) / r.width) * L
    setChoisi(p.reduce((a, q, k) => (Math.abs(x(q.le) - vx) < Math.abs(x(p[a].le) - vx) ? k : a), 0))
  }
  return (
    <figure className="graphique">
      <figcaption aria-live="polite"><b>{texteMesure(p[i].valeur, m, s)}</b><span className="note">{dateCourte(p[i].le)}</span></figcaption>
      <div className="trace" ref={boite}><svg viewBox={`0 0 ${L} ${H}`} role="img" tabIndex={0} aria-label={`${p.length} séances, de ${texteMesure(p[0].valeur, m, s)} à ${texteMesure(p[p.length - 1].valeur, m, s)}`}
        onPointerDown={viser} onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && viser(e)}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') setChoisi(Math.max(0, i - 1)); if (e.key === 'ArrowRight') setChoisi(Math.min(p.length - 1, i + 1)) }}>
        {g.map((n) => (
          <g key={n}>
            <line x1={G} x2={L - D} y1={y(n)} y2={y(n)} className="grille-fine" />
            <text x={G - 8} y={y(n) + 4} textAnchor="end">{(n / u).toLocaleString('fr-CH')}{u > 1 && '\u00a0min'}</text>
          </g>
        ))}
        <text x={G} y={H - 6}>{dateCourte(t0)}</text>
        {t1 !== t0 && <text x={L - D} y={H - 6} textAnchor="end">{dateCourte(t1)}</text>}
        <line x1={x(p[i].le)} x2={x(p[i].le)} y1={HAUT} y2={H - BAS} className="repere" />
        {p.length > 1 && <polyline points={p.map((q) => `${x(q.le)},${y(q.valeur)}`).join(' ')} className="courbe" />}
        {p.length <= 24 && p.map((q) => <circle key={q.seance} cx={x(q.le)} cy={y(q.valeur)} r="4" className="point" />)}
        <circle cx={x(p[i].le)} cy={y(p[i].valeur)} r="7" className="point choisi" />
      </svg></div>
    </figure>
  )
}
