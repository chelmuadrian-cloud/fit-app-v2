import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { devant, MACHINES, MONDE, projeter, rectDe, teteDe, type Pose } from '../amis/carte'
import { dejaLaPlace, dessinerPlace } from '../atelier'
import { Bulle } from './Bulle'
import { Icone } from './Cadre'

const BASE = `${import.meta.env.BASE_URL}carte/`
/** Les morceaux fins : la carte deux fois plus précise, chargée seulement là où l'on regarde de près. */
const MORCEAU = { l: 437.5, h: 409, nx: 8, ny: 10 }
/** Sous cette taille, on ne lit plus les noms : une initiale suffit. */
const LOIN = 0.2
const TIGE = 33
type Vue = { s: number; x: number; y: number }
const enPlace = (q: { left: number; top: number; width: number; height: number }) => ({ left: q.left, top: q.top, width: q.width, height: q.height })
const boite = ([left, top, width, height]: [number, number, number, number]) => enPlace({ left, top, width, height })
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Une personne vue d'en haut, à sa machine ou à sa place. La machine vide reste jusqu'à ce que l'image soit prête. */
function Personne({ q }: { q: Pose }) {
  const rect = rectDe(q.place), demande = { geste: q.geste, look: q.look, place: q.place, rect }, cle = JSON.stringify(demande)
  const [url, setUrl] = useState(() => dejaLaPlace(demande))
  useEffect(() => {
    let la = true
    const deja = dejaLaPlace(demande)
    setUrl(deja)
    if (!deja) dessinerPlace(demande, () => la).then((u) => { if (la && u) setUrl(u) }, (e) => console.warn('fit-app : personne impossible à dessiner', e))
    return () => { la = false }
  }, [cle])
  if (url) return <img className="quelquun" src={url} alt="" draggable={false} style={{ ...boite(rect), zIndex: devant(q.place) }} />
  return q.machine ? <Machine id={q.place.id} /> : null
}
const Machine = ({ id }: { id: string }) => { const q = MACHINES.find((x) => x.id === id)!; return <img src={`${BASE}${id}.webp`} alt="" draggable={false} style={{ ...boite(rectDe(q)), zIndex: devant(q) }} /> }

/** centre : la personne à montrer ; n change à chaque demande, même pour la même personne. */
export function Carte({ poses, centre, ouvrir }: { poses: Pose[]; centre: { id: string; n: number } | null; ouvrir: (q: Pose) => void }) {
  const scene = useRef<HTMLDivElement>(null), monde = useRef<HTMLDivElement>(null), bulles = useRef(new Map<string, HTMLElement>())
  const vue = useRef<Vue>({ s: 0, x: 0, y: 0 }), anim = useRef(0), repos = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [etat, setEtat] = useState<'attend' | 'la' | 'non'>('attend')
  const [toute, setToute] = useState(false)
  const [fins, setFins] = useState<string[]>([])
  const tetes = useMemo(() => poses.map((q) => ({ q, ...teteDe(q.place, q.geste) })), [poses])
  const libres = MACHINES.filter((x) => !poses.some((q) => q.place.id === x.id))

  const mini = () => { const b = scene.current!; return Math.max(b.clientWidth / MONDE.l, Math.min(b.clientHeight / MONDE.h, 1)) }
  const MAXI = 0.85
  const borner = (v: Vue): Vue => {
    const b = scene.current!, s = Math.min(MAXI, Math.max(mini(), v.s)), un = (p: number, long: number, cadre: number) => (long <= cadre ? (cadre - long) / 2 : Math.min(0, Math.max(cadre - long, p)))
    return { s, x: un(v.x, MONDE.l * s, b.clientWidth), y: un(v.y, MONDE.h * s, b.clientHeight) }
  }
  const peindre = useCallback((v: Vue) => {
    const b = scene.current
    if (!b?.clientWidth) return
    vue.current = v = borner(v)
    monde.current!.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.s})`
    b.classList.toggle('loin', v.s < LOIN)
    // un nom caché par un autre monte d'un cran, au bout de sa tige
    const pris: { x: number; y: number; l: number; h: number; el: HTMLElement; plus: number }[] = [], crans = v.s < LOIN ? 2 : 5
    for (const t of [...tetes].sort((a, c) => Number(!!c.q.moi) - Number(!!a.q.moi) || c.y - a.y)) {
      const el = bulles.current.get(t.q.id)
      if (!el) continue
      const l = (el.offsetWidth || 40) + 5, h = (el.offsetHeight || 30) + 4, x = t.x * v.s, y = t.y * v.s
      const gene = (k: number) => pris.find((r) => Math.abs(r.x - x) < (r.l + l) / 2 && Math.abs(r.y - (y - k * TIGE)) < (r.h + h) / 2)
      let k = 0
      while (k < crans && gene(k)) k++
      // vus de trop loin, les suivants se comptent sur le nom d'à côté : « +3 »
      const plein = k === crans && gene(k)
      el.classList.toggle('cache', !!plein)
      if (plein) { plein.plus++; continue }
      pris.push({ x, y: y - k * TIGE, l, h, el, plus: 0 })
      el.style.transform = `translate(${x + v.x}px,${y + v.y - k * TIGE - 7}px) translate(-50%,-100%)`
      el.style.setProperty('--tige', `${k * TIGE}px`)
      el.style.zIndex = String(500 - k)
    }
    for (const r of pris) if (r.plus) r.el.dataset.plus = `+${r.plus}`; else delete r.el.dataset.plus
    clearTimeout(repos.current)
    repos.current = setTimeout(() => {
      setToute(vue.current.s <= mini() * 1.04)
      const w = vue.current, fin = w.s * Math.min(3, devicePixelRatio || 1) > 0.9, l: string[] = []
      if (fin) for (let j = Math.max(0, Math.floor(-w.y / w.s / MORCEAU.h)); j < MORCEAU.ny && j * MORCEAU.h * w.s + w.y < b.clientHeight; j++) for (let i = Math.max(0, Math.floor(-w.x / w.s / MORCEAU.l)); i < MORCEAU.nx && i * MORCEAU.l * w.s + w.x < b.clientWidth; i++) l.push(`${i}-${j}`)
      // les derniers vus restent un moment : revenir en arrière ne clignote pas
      setFins((a) => { const n = fin ? [...a.filter((x) => !l.includes(x)), ...l].slice(-28) : []; return n.join() === a.join() ? a : n })
    }, 140)
  }, [tetes])
  /** Glisse jusqu'à un point de la carte, posé à la hauteur « ou » du cadre. */
  const aller = useCallback((s2: number, x: number, y: number, ou = 0.55, duree = 460) => {
    cancelAnimationFrame(anim.current)
    const b = scene.current!, d = vue.current, s = Math.min(MAXI, Math.max(mini(), s2)), but = borner({ s, x: b.clientWidth / 2 - x * s, y: b.clientHeight * ou - y * s })
    if (!d.s || calme()) return peindre(but)
    const t0 = performance.now(), pas = (t: number) => { const k = Math.min(1, (t - t0) / duree), u = 1 - (1 - k) ** 3; peindre({ s: d.s + (but.s - d.s) * u, x: d.x + (but.x - d.x) * u, y: d.y + (but.y - d.y) * u }); if (k < 1) anim.current = requestAnimationFrame(pas) }
    anim.current = requestAnimationFrame(pas)
  }, [peindre])
  const versSalle = useCallback((duree?: number) => {
    // la salle entière, ou moi si je suis ailleurs
    const moi = tetes.find((t) => t.q.moi), b = scene.current!, c = projeter(9, 0, 8), k = b.clientWidth / 1500
    if (moi && Math.hypot(moi.x - c.x, moi.y - c.y) > 700) aller(k * 1.25, moi.x, moi.y + 60, 0.55, duree)
    else aller(k, c.x + 20, c.y - 20, 0.52, duree)
  }, [tetes, aller])

  useEffect(() => {
    // d'abord toute la ville, puis on descend vers la salle
    const b = scene.current!, voir = () => peindre(vue.current.s ? vue.current : { s: 0, x: 0, y: (b.clientHeight - MONDE.h * mini()) / 2 })
    const o = new ResizeObserver(voir)
    o.observe(b)
    voir()
    return () => o.disconnect()
  }, [peindre])
  const arrive = useRef(false)
  useEffect(() => {
    if (etat !== 'la' || arrive.current) return
    const t = setTimeout(() => { arrive.current = true; versSalle(1100) }, 350)
    return () => clearTimeout(t)
  }, [etat, versSalle])
  // les noms arrivent après la carte : ils prennent leur place dès qu'ils sont là
  useLayoutEffect(() => { if (vue.current.s) peindre(vue.current) }, [etat, poses, peindre])
  useEffect(() => () => { cancelAnimationFrame(anim.current); clearTimeout(repos.current) }, [])
  useEffect(() => {
    const t = centre && tetes.find((x) => x.q.id === centre.id)
    if (t) aller(Math.max(0.5, vue.current.s), t.x, t.y + 60, 0.5)
  }, [centre])

  /* ---- Les doigts ---- */
  const doigts = useRef(new Map<number, [number, number]>()), glisse = useRef(false), depart = useRef<[number, number]>([0, 0]), ecart = useRef(0)
  const grossir = (k: number, x: number, y: number) => { const v = vue.current, s = Math.min(MAXI, Math.max(mini(), v.s * k)); peindre({ s, x: x - ((x - v.x) * s) / v.s, y: y - ((y - v.y) * s) / v.s }) }
  const poser = (e: PointerEvent) => {
    cancelAnimationFrame(anim.current)
    doigts.current.set(e.pointerId, [e.clientX, e.clientY])
    if (doigts.current.size === 1) { glisse.current = false; depart.current = [e.clientX, e.clientY] }
    ecart.current = 0
  }
  const bouger = (e: PointerEvent) => {
    const d = doigts.current.get(e.pointerId)
    if (!d) return
    if (!glisse.current && doigts.current.size === 1 && Math.hypot(e.clientX - depart.current[0], e.clientY - depart.current[1]) < 8) return
    if (!glisse.current) { glisse.current = true; for (const id of doigts.current.keys()) scene.current!.setPointerCapture(id) }
    doigts.current.set(e.pointerId, [e.clientX, e.clientY])
    if (doigts.current.size === 1) return peindre({ ...vue.current, x: vue.current.x + e.clientX - d[0], y: vue.current.y + e.clientY - d[1] })
    if (doigts.current.size !== 2) return
    const [a, b] = [...doigts.current.values()], r = scene.current!.getBoundingClientRect(), l = Math.hypot(a[0] - b[0], a[1] - b[1])
    if (ecart.current) grossir(l / ecart.current, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top)
    ecart.current = l
  }
  const lever = (e: PointerEvent) => {
    doigts.current.delete(e.pointerId)
    ecart.current = 0
    // le « clic » qui suit un glissement ne compte pas ; le suivant, oui
    if (!doigts.current.size) setTimeout(() => { if (!doigts.current.size) glisse.current = false }, 60)
  }
  useEffect(() => {
    const b = scene.current!, rouler = (e: WheelEvent) => { e.preventDefault(); const r = b.getBoundingClientRect(); grossir(Math.exp(-e.deltaY / 500), e.clientX - r.left, e.clientY - r.top) }
    b.addEventListener('wheel', rouler, { passive: false })
    return () => b.removeEventListener('wheel', rouler)
  })
  /** Toucher la personne elle-même marche aussi : la plus proche du doigt. */
  const toucher = (e: { clientX: number; clientY: number; target: EventTarget }) => {
    if (glisse.current || (e.target as Element).closest('button')) return
    const r = scene.current!.getBoundingClientRect(), v = vue.current, x = (e.clientX - r.left - v.x) / v.s, y = (e.clientY - r.top - v.y) / v.s
    const [p] = tetes.map((t) => [Math.hypot(t.x - x, t.y + 60 - y), t.q] as const).sort((a, b) => a[0] - b[0])
    if (p && p[0] * v.s < Math.max(24, 80 * v.s)) ouvrir(p[1])
  }

  return (
    <div className="scene" ref={scene} onPointerDown={poser} onPointerMove={bouger} onPointerUp={lever} onPointerCancel={lever} onClick={toucher}>
      <div className="monde" ref={monde} style={{ width: MONDE.l, height: MONDE.h }}>
        <img src={`${BASE}carte.webp`} width={MONDE.l} height={MONDE.h} draggable={false} onLoad={() => setEtat('la')} onError={() => setEtat('non')} alt="Une carte vue de haut, à Fribourg : la salle en plein air, le basket, le foot, le unihockey, la piste de course, la route à vélo et la montagne enneigée." />
        {fins.map((k) => { const [i, j] = k.split('-').map(Number); return <img key={k} src={`${BASE}${k}.webp`} alt="" draggable={false} style={enPlace({ left: i * MORCEAU.l, top: j * MORCEAU.h, width: MORCEAU.l, height: MORCEAU.h })} onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} /> })}
        {etat === 'la' && <>
          {libres.map((x) => <Machine key={x.id} id={x.id} />)}
          {poses.map((q) => <Personne key={q.id} q={q} />)}
          <img src={`${BASE}guirlandes.webp`} alt="" draggable={false} style={{ left: 1250, top: 1850, width: 950, height: 850, zIndex: 1400 }} />
        </>}
      </div>
      {etat === 'la' && poses.map((q) => (
        <button type="button" key={q.id} className={`qui ${q.moi ? 'toi' : ''}`} ref={(el) => { if (el) bulles.current.set(q.id, el); else bulles.current.delete(q.id) }} aria-label={q.moi ? 'Moi' : `Voir ${q.nom}`} onClick={() => { if (!glisse.current) ouvrir(q) }}>
          <Bulle nom={q.nom} b={q.vitrine.bulle} moi={q.moi} />
        </button>
      ))}
      {etat === 'attend' && <i className="attend" aria-hidden="true" />}
      {etat === 'non' && <p className="petit-texte" role="status">La carte n’est pas encore sur ce téléphone. Ouvre-la une fois avec du réseau.</p>}
      {etat === 'la' && <button type="button" className="rond tout-voir" aria-label={toute ? 'Voir la salle' : 'Voir toute la carte'} onClick={() => (toute ? versSalle(700) : aller(0, MONDE.l / 2, MONDE.h / 2, 0.5))}><Icone n={toute ? 'loupe' : 'plein'} /></button>}
    </div>
  )
}
