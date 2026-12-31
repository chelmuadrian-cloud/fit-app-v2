import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { devant, MACHINES, MONDE, projeter, rectDe, teteDe, type Pose } from '../amis/carte'
import { demander, ecouterImages, image, lire, MACHINES_VIDES, manque, morceaux, PX_VILLE, quitter, utiles, VILLE, type Image } from '../amis/images-carte'
import planche from '../amis/planche.json'
import { dessinerPlace, type SurCarte } from '../atelier'
import { Bulle } from './Bulle'
import { Icone } from './Cadre'

/** Sous cette taille, on ne lit plus les noms : une initiale suffit. */
const LOIN = 0.2
const MAXI = 0.85
const TIGE = 33
type Vue = { s: number; x: number; y: number }
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** Au-delà de trois points par point, l'œil ne voit plus la différence, le téléphone si. */
const densite = () => Math.min(3, devicePixelRatio || 1)
const PIECES = planche as unknown as Record<string, [number, number, number, number, number, number, number, number]>

// Les versions normales et détaillées visibles survivent aux déplacements.
const MAX_IMAGES = 80
const dessinees = new Map<string, { image: Image; le: number }>()
const cleDe = (d: SurCarte) => JSON.stringify([d.geste, d.look, d.place, d.k])
const demandeDe = (q: Pose, k: number): SurCarte => ({ geste: q.geste, look: q.look, place: q.place, rect: rectDe(q.place), k })
// Les clés des tenues et l'ordre des étiquettes restent les mêmes pendant un déplacement.
const dessinDe = (q: Pose) => {
  const d = demandeDe(q, 1)
  return { rect: d.rect, normal: cleDe(d), fin: cleDe({ ...d, k: 2 }) }
}
/** Le temps que met quelqu'un à apparaître. */
const VENUE = 260

/** centre : la personne à montrer ; n change à chaque demande, même pour la même personne. */
export function Carte({ poses, centre, ouvrir }: { poses: Pose[]; centre: { id: string; n: number } | null; ouvrir: (q: Pose) => void }) {
  const ciel = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null), toile = useRef<HTMLCanvasElement>(null), bulles = useRef(new Map<string, HTMLElement>()), mesures = useRef(new Map<string, [number, number]>())
  const vue = useRef<Vue>({ s: 0, x: 0, y: 0 }), anim = useRef(0), image1 = useRef(0), repos = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [etat, setEtat] = useState<'attend' | 'la' | 'non'>(() => (image(VILLE) ? 'la' : 'attend'))
  const [toute, setToute] = useState(false)
  /** De près, les personnes se redessinent deux fois plus finement. */
  const [zone, setZone] = useState<Vue | null>(null)
  /** On est arrivé : dessiner quelqu'un prend tout le téléphone, et ferait sauter la descente. */
  const arrivee = useRef<{ p: Promise<void>; ok: () => void }>(undefined as never)
  if (!arrivee.current) { let ok = () => {}; arrivee.current = { p: new Promise<void>((r) => { ok = r }), ok } }
  // Sans personnage (lien d’essai), garder la vue d’ensemble jusqu’au premier geste.
  const loin = useRef(false), arrive = useRef(poses.length === 0)
  const tetes = useMemo(() => poses.map((q) => ({ q, ...teteDe(q.place, q.geste) }))
    .sort((a, c) => Number(!!c.q.moi) - Number(!!a.q.moi) || c.y - a.y), [poses])
  // du plus loin au plus près de nous ; les guirlandes passent devant tout le monde
  const rangs = useMemo(() => {
    const pris = new Set(poses.map((q) => q.place.id))
    return [
      ...MACHINES.filter((x) => !pris.has(x.id)).map((x) => ({ id: x.id, dessin: null, z: devant(x) })),
      ...poses.map((q) => ({ id: q.place.id, dessin: dessinDe(q), z: devant(q.place) })),
    ].sort((a, b) => a.z - b.z)
  }, [poses])

  const mini = () => { const b = scene.current!; return Math.max(b.clientWidth / MONDE.l, Math.min(b.clientHeight / MONDE.h, 1)) }
  const borner = (v: Vue): Vue => {
    const b = scene.current!, s = Math.min(MAXI, Math.max(mini(), v.s)), un = (p: number, long: number, cadre: number) => (long <= cadre ? (cadre - long) / 2 : Math.min(0, Math.max(cadre - long, p)))
    return { s, x: un(v.x, MONDE.l * s, b.clientWidth), y: un(v.y, MONDE.h * s, b.clientHeight) }
  }
  /** La vue qui montre un point à la hauteur « ou » du cadre. */
  const viser = (s2: number, x: number, y: number, ou: number): Vue => { const b = scene.current!, s = Math.min(MAXI, Math.max(mini(), s2)); return borner({ s, x: b.clientWidth / 2 - x * s, y: b.clientHeight * ou - y * s }) }
  /** La salle entière, ou moi si je suis ailleurs. */
  const chezMoi = (): Vue => {
    const moi = tetes.find((t) => t.q.moi), c = projeter(9, 0, 8), k = scene.current!.clientWidth / 1500
    return moi && Math.hypot(moi.x - c.x, moi.y - c.y) > 700 ? viser(k * 1.25, moi.x, moi.y + 60, 0.55) : viser(k, c.x + 20, c.y - 20, 0.52)
  }
  /** Ce que montre l'écran, en points de la carte. */
  const cadre = (v: Vue) => { const b = scene.current!; return [-v.x / v.s, -v.y / v.s, b.clientWidth / v.s, b.clientHeight / v.s] as const }
  /**
   * Dessine ce qui se voit, et rien d'autre. D'abord la vue d'ensemble, toujours entière, puis par-dessus les morceaux plus fins déjà arrivés :
   * on peut zoomer et dézoomer sans attendre, l'image s'affine au lieu de se trouer.
   */
  const dessiner = useCallback(() => {
    image1.current = 0
    const c = toile.current, b = scene.current, v = vue.current, D = densite()
    if (!c || !b?.clientWidth || !v.s) return
    const l = Math.round(b.clientWidth * D), h = Math.round(b.clientHeight * D)
    if (c.width !== l || c.height !== h) { c.width = l; c.height = h }
    const g = c.getContext('2d', { alpha: false })!, q = v.s * D, ox = v.x * D, oy = v.y * D, t = performance.now()
    let encore = false
    // les bords tombent sur des points entiers : aucune couture entre deux morceaux
    const poser = (i: Image, x: number, y: number, w: number, H: number) => { const a = Math.round(ox + x * q), e = Math.round(oy + y * q); g.drawImage(i, a, e, Math.round(ox + (x + w) * q) - a, Math.round(oy + (y + H) * q) - e) }
    g.imageSmoothingQuality = 'medium'
    const ville = image(VILLE)
    const [cx, cy, cl, ch] = cadre(v)
    // Dès que tous les morceaux visibles sont là, ils couvrent déjà le panorama.
    const details = q > PX_VILLE * 1.05 ? morceaux(cx, cy, cl, ch) : []
    if (!details.length || details.some(([n]) => !image(n))) {
      if (ville) poser(ville, 0, 0, MONDE.l, MONDE.h)
      else { g.fillStyle = '#6f9f58'; g.fillRect(0, 0, l, h) }
    }
    for (const [n, x, y, w, H] of details) { const i = image(n); if (i) poser(i, x, y, w, H) }
    const visible = (x: number, y: number, w: number, h: number) => x <= cx + cl && y <= cy + ch && x + w >= cx && y + h >= cy
    const pieces = image(MACHINES_VIDES), piece = (id: string) => {
      const p = pieces && PIECES[id]
      if (p && visible(p[4], p[5], p[6], p[7])) g.drawImage(pieces, p[0], p[1], p[2], p[3], ox + p[4] * q, oy + p[5] * q, p[6] * q, p[7] * q)
    }
    for (const { id, dessin } of rangs) {
      if (!dessin) { piece(id); continue }
      const [x, y, w, H] = dessin.rect
      if (!visible(x, y, w, H)) continue
      const fait = q > 1.15 ? dessinees.get(dessin.fin) ?? dessinees.get(dessin.normal) : dessinees.get(dessin.normal) ?? dessinees.get(dessin.fin)
      const a = fait ? Math.min(1, (t - fait.le) / VENUE) : 0
      // la machine vide reste jusqu'à ce que la personne soit là
      if (a < 1) piece(id)
      if (!fait) continue
      g.globalAlpha = a
      g.drawImage(fait.image, ox + x * q, oy + y * q, w * q, H * q)
      g.globalAlpha = 1
      if (a < 1) encore = true
    }
    piece('guirlandes')
    if (encore) image1.current = requestAnimationFrame(dessiner)
  }, [rangs])
  /** Une seule image par rafraîchissement, même si plusieurs choses changent. */
  const redessiner = useCallback(() => { if (!image1.current) image1.current = requestAnimationFrame(dessiner) }, [dessiner])
  const charger = useCallback((v: Vue) => { const [x, y, l, h] = cadre(v); demander(utiles(v.s * densite(), x, y, l, h)) }, [])
  /** but : là où l'on va, pour ne charger que ce qui servira. */
  const peindre = useCallback((v: Vue, but?: Vue) => {
    const b = scene.current
    if (!b?.clientWidth) return
    vue.current = v = borner(v)
    if (ciel.current) ciel.current.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.s})`
    redessiner()
    if (b.classList.toggle('loin', v.s < LOIN) !== loin.current) { loin.current = !loin.current; mesures.current.clear() }
    // un nom caché par un autre monte d'un cran, au bout de sa tige
    const pris: { x: number; y: number; l: number; h: number; el: HTMLElement; plus: number }[] = [], crans = v.s < LOIN ? 2 : 5
    for (const t of tetes) {
      const el = bulles.current.get(t.q.id)
      if (!el) continue
      // mesurée une fois : la mesurer à chaque image ferait ramer
      let m = mesures.current.get(t.q.id)
      if (!m) mesures.current.set(t.q.id, m = [(el.offsetWidth || 40) + 5, (el.offsetHeight || 30) + 4])
      const [l, h] = m, x = t.x * v.s, y = t.y * v.s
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
    // avant de descendre, on prépare déjà l'endroit où l'on va
    charger(but ?? (arrive.current ? v : chezMoi()))
    clearTimeout(repos.current)
    repos.current = setTimeout(() => {
      setToute(vue.current.s <= mini() * 1.04)
      setZone({ ...vue.current })
    }, 140)
  }, [tetes, redessiner, charger])
  /** Glisse jusqu'à une autre vue. */
  const aller = useCallback((but: Vue, duree = 460) => {
    cancelAnimationFrame(anim.current)
    const d = vue.current
    if (!d.s || calme()) return peindre(but)
    const t0 = performance.now(), pas = (t: number) => { const k = Math.min(1, (t - t0) / duree), u = 1 - (1 - k) ** 3; peindre({ s: d.s + (but.s - d.s) * u, x: d.x + (but.x - d.x) * u, y: d.y + (but.y - d.y) * u }, but); if (k < 1) anim.current = requestAnimationFrame(pas) }
    anim.current = requestAnimationFrame(pas)
  }, [peindre])
  const versSalle = useCallback((duree?: number) => aller(chezMoi(), duree), [aller])

  useEffect(() => {
    // d'abord toute la ville, puis on descend vers la salle
    const b = scene.current!, voir = () => peindre(vue.current.s ? vue.current : { s: 0, x: 0, y: (b.clientHeight - MONDE.h * mini()) / 2 })
    const o = new ResizeObserver(voir)
    o.observe(b)
    voir()
    return () => o.disconnect()
  }, [peindre])
  useEffect(() => {
    if (etat !== 'la' || arrive.current) return
    const t = setTimeout(() => { arrive.current = true; versSalle(1100) }, 350)
    return () => clearTimeout(t)
  }, [etat, versSalle])
  // la file des dessins ne reste jamais bloquée : ni si la carte tarde, ni si l'on s'en va
  useEffect(() => { const { ok } = arrivee.current, t = setTimeout(ok, etat === 'la' ? 1500 : etat === 'non' ? 0 : 5000); return () => clearTimeout(t) }, [etat])
  useEffect(() => () => arrivee.current.ok(), [])
  // les noms arrivent après la carte : ils prennent leur place dès qu'ils sont là
  useLayoutEffect(() => { mesures.current.clear(); if (vue.current.s) peindre(vue.current) }, [etat, poses, peindre])
  useEffect(() => ecouterImages(() => { setEtat(image(VILLE) ? 'la' : manque(VILLE) ? 'non' : 'attend'); redessiner() }), [redessiner])
  // Charger d'abord les personnes visibles, puis la finesse utile après le geste.
  useEffect(() => {
    if (!scene.current?.clientWidth || !vue.current.s) return
    let la = true
    const v = zone ?? chezMoi(), [x, y, w, h] = cadre(v)
    const visibles = poses.filter((q) => {
      const [a, b, l, t] = rectDe(q.place)
      return a <= x + w && a + l >= x && b <= y + h && b + t >= y
    })
    const garder = (cle: string, image: Image, le: number) => {
      dessinees.delete(cle)
      dessinees.set(cle, { image, le })
      if (dessinees.size > MAX_IMAGES) {
        const ancienne = dessinees.keys().next().value!, i = dessinees.get(ancienne)!.image
        dessinees.delete(ancienne)
        if ('close' in i) i.close()
      }
    }
    const charger = async (q: Pose, k: number) => {
      const d = demandeDe(q, k), cle = cleDe(d), deja = dessinees.get(cle)
      if (deja) return garder(cle, deja.image, deja.le)
      const u = await dessinerPlace(d, () => la, arrivee.current.p)
      if (!u || !la || dessinees.has(cle)) return
      const i = await lire(u)
      if (!la || dessinees.has(cle)) { if ('close' in i) i.close(); return }
      garder(cle, i, k > 1 ? 0 : performance.now())
      redessiner()
    }
    const lancer = (k: number) => Promise.all(visibles.map((q) => charger(q, k).catch((e) => console.warn('fit-app : personne impossible à dessiner', e))))
    void lancer(1).then(() => { if (la && v.s * densite() > 1.15) void lancer(2) })
    return () => { la = false }
  }, [poses, zone, redessiner])
  useEffect(() => () => { cancelAnimationFrame(anim.current); cancelAnimationFrame(image1.current); clearTimeout(repos.current); quitter() }, [])
  useEffect(() => {
    const t = centre && tetes.find((x) => x.q.id === centre.id)
    if (t) aller(viser(Math.max(0.5, vue.current.s), t.x, t.y + 60, 0.5))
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
      <canvas ref={toile} role="img" aria-label="Une carte vue de haut, à Fribourg : la salle en plein air, le basket, le foot, le unihockey, la piste de course, la route à vélo et la montagne enneigée." />
      {etat === 'la' && <div className="ciel-ville" ref={ciel} aria-hidden="true"><img src={`${import.meta.env.BASE_URL}3d/avion.webp`} alt="" draggable={false} /></div>}
      {etat === 'la' && poses.map((q) => (
        <button type="button" key={q.id} className={`qui ${q.moi ? 'toi' : ''}`} ref={(el) => { if (el) bulles.current.set(q.id, el); else bulles.current.delete(q.id) }} aria-label={q.moi ? 'Moi' : `Voir ${q.nom}`} onClick={() => { if (!glisse.current) ouvrir(q) }}>
          <Bulle nom={q.nom} b={q.vitrine.bulle} moi={q.moi} />
        </button>
      ))}
      {etat === 'attend' && <i className="attend" aria-hidden="true" />}
      {etat === 'non' && <p className="petit-texte" role="status">La carte n’est pas encore sur ce téléphone. Ouvre-la une fois avec du réseau.</p>}
      {etat === 'la' && <button type="button" className="rond tout-voir" aria-label={toute ? 'Voir la salle' : 'Voir toute la carte'} onClick={() => (toute ? versSalle(700) : aller(viser(0, MONDE.l / 2, MONDE.h / 2, 0.5)))}><Icone n={toute ? 'loupe' : 'plein'} /></button>}
    </div>
  )
}
