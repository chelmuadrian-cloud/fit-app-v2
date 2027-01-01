import { debutJour, lundi } from './agenda'
import { complete, totalDe } from './course'
import { chronologie } from './historique'
import type { SeanceFaite } from './seance'
import { dureeSeance, estCardio, nombreSeries } from './seance'
import { estSport } from './sport'

/* ---- Les points : toujours recalculés depuis les séances, jamais enregistrés ---- */
export const POINTS = { seance: 10, serie: 1, record: 10, semaine: 20, cardio: 5, sport: 10 }
/** Une séance de sport : 10 points, plus 1 par 5 minutes, 30 au plus. À peu près autant qu'une séance de musculation. */
export const pointsSport = (minutes: number) => Math.min(30, POINTS.sport + Math.floor(minutes / 5))
export const DUREE_MIN = 15 * 60_000
export const DUREE_CARDIO = 10 * 60_000
/** Séances faites avant la version 0.8 : le nombre de jours prévus n'était pas noté. */
const JOURS_PAR_DEFAUT = 3

export type Gain = { seance: number; series: number; records: number; semaine: number; total: number; refus: '' | 'courte' | 'incomplete' | 'jour' | 'cardio' | 'cardios' }

// Ces résultats ne sont jamais synchronisés. Une nouvelle liste ou un changement
// de fuseau relance le calcul des journées et des semaines.
const parHistorique = new WeakMap<SeanceFaite[], { decalage: number; gains: Map<string, Gain> }>()

/** Ce que rapporte chaque séance. Une seule compte par jour : celle qui rapporte le plus. Le cardio a ses propres points, plus petits, une fois par jour aussi. */
export function gains(h: SeanceFaite[]): Map<string, Gain> {
  const cache = parHistorique.get(h), decalage = new Date().getTimezoneOffset()
  if (cache?.decalage === decalage) return cache.gains
  const r = new Map<string, Gain>()
  const meilleurs = new Map<string, number>()
  const parJour = new Map<number, SeanceFaite>()
  // À heure identique, les points départagent par identifiant, sans changer
  // l'ordre du calendrier ou celui des trophées.
  const tri = chronologie(h)
  const ordre = tri.some((f, i) => i && f.debut === tri[i - 1].debut)
    ? [...tri].sort((a, b) => a.debut - b.debut || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    : tri
  const cardios = new Map<number, SeanceFaite>()
  const rien = { seance: 0, series: 0, records: 0, semaine: 0, total: 0 }
  // Toutes les candidates du jour se comparent aux mêmes records. Seule la
  // gagnante peut changer les références des prochains jours pour les points.
  let date: number | undefined, retenus: Map<string, number> | undefined
  const concourir = (debut: number, f: SeanceFaite, g: Gain, mesures?: Map<string, number>) => {
    r.set(f.id, g)
    if (g.refus) return
    const autre = parJour.get(debut)
    const perdante = !autre ? null : r.get(autre.id)!.total >= g.total ? f : autre
    if (perdante) r.set(perdante.id, { ...rien, refus: 'jour' })
    if (perdante !== f) {
      parJour.set(debut, f)
      retenus = mesures
    }
  }
  for (const f of ordre) {
    const debut = debutJour(f.debut)
    if (date !== debut) {
      if (retenus) for (const [cle, v] of retenus) meilleurs.set(cle, Math.max(meilleurs.get(cle) ?? v, v))
      date = debut
      retenus = undefined
    }
    if (estCardio(f)) {
      const refus = dureeSeance(f) < DUREE_CARDIO ? 'cardio' : cardios.has(debut) ? 'cardios' : ''
      r.set(f.id, refus ? { ...rien, refus } : { ...rien, seance: POINTS.cardio, total: POINTS.cardio, refus })
      if (!refus) cardios.set(debut, f)
      continue
    }
    if (estSport(f)) {
      // une séance par jour, salle ou sport : celle qui rapporte le plus
      const n = dureeSeance(f) < DUREE_MIN ? 0 : pointsSport(f.sport!.minutes)
      concourir(debut, f, n ? { ...rien, seance: POINTS.sport, series: n - POINTS.sport, total: n, refus: '' } : { ...rien, refus: 'courte' })
      continue
    }
    const n = nombreSeries(f)
    const refus = dureeSeance(f) < DUREE_MIN ? 'courte' : f.prevu && n * 2 < f.prevu.series ? 'incomplete' : ''
    if (refus) {
      r.set(f.id, { ...rien, refus })
      continue
    }
    const vus = new Map<string, number>()
    if (f.course) {
      // Un seul record par catégorie, le temps le plus court est le meilleur.
      if (complete(f)) vus.set(`course|${f.course.qui}|${f.course.division}|${f.course.maison}`, -totalDe(f))
    } else for (const e of f.exercices) {
      for (const s of e.series) {
        const cle = `${e.exercice}|${s.poids !== null && e.unite === 'rep' ? 'kg' : e.unite}`
        vus.set(cle, Math.max(vus.get(cle) ?? 0, cle.endsWith('kg') ? s.poids! : s.nombre))
      }
    }
    let records = 0
    for (const [cle, v] of vus) {
      const avant = meilleurs.get(cle)
      // la première fois sert de départ : ce n'est pas encore un record
      if (avant !== undefined && v > avant) records++
    }
    const g: Gain = { seance: POINTS.seance, series: n * POINTS.serie, records: records * POINTS.record, semaine: 0, total: 0, refus }
    g.total = g.seance + g.series + g.records
    concourir(debut, f, g, vus)
  }
  const semaines = new Map<number, { n: number; donne: boolean }>()
  // du cardio ne remplace pas une séance, sauf si la semaine n'est faite que de cardio
  for (const f of [...parJour.values(), ...[...cardios.values()].filter((x) => x.prevu)].sort((a, b) => a.debut - b.debut)) {
    const c = lundi(f.debut), s = semaines.get(c) ?? { n: 0, donne: false }
    s.n++
    if (!s.donne && s.n >= (f.prevu?.jours ?? JOURS_PAR_DEFAUT)) {
      s.donne = true
      const g = r.get(f.id)!
      r.set(f.id, { ...g, semaine: POINTS.semaine, total: g.total + POINTS.semaine })
    }
    semaines.set(c, s)
  }
  parHistorique.set(h, { decalage, gains: r })
  return r
}
export const totalGagne = (h: SeanceFaite[]) => [...gains(h).values()].reduce((n, g) => n + g.total, 0)

export const REFUS: Record<Exclude<Gain['refus'], ''>, string> = {
  courte: 'Pas de points : la séance a duré moins de 15 minutes.',
  incomplete: 'Pas de points : moins de la moitié des séries prévues.',
  jour: 'Pas de points : une seule séance compte par jour.',
  cardio: 'Pas de points : le cardio compte à partir de 10 minutes.',
  cardios: 'Pas de points : un seul cardio compte par jour.',
}

/* ---- Les étoiles : selon les points gagnés, même dépensés ---- */
export const ETOILES = [0, 300, 900, 2000, 4000]
export const etoiles = (total: number) => ETOILES.filter((x) => total >= x).length

/* ---- La boutique : prix fixes, rien au hasard, rien ne se perd. Un identifiant publié ne change jamais. ---- */
export const COULEURS = { noir: 'Noir', blanc: 'Blanc', marine: 'Marine', turquoise: 'Turquoise', vert: 'Vert', jaune: 'Jaune', rouge: 'Rouge', violet: 'Violet' } as const
/** « or » se gagne : 100 séances. */
export type Couleur = keyof typeof COULEURS | 'or'
export type Rayon = 'haut' | 'bas' | 'pieds' | 'acc' | 'materiel' | 'pose' | 'bulle'
/** place : deux accessoires de la même place ne se portent pas ensemble. fixe : une seule couleur. trophee : ne s'achète pas, se gagne. */
export type Article = { id: string; nom: string; prix: number; rayon: Rayon; place?: 'tete' | 'taille'; fixe?: true; trophee?: string }
export const ARTICLES: Article[] = [
  { id: 'debardeur', rayon: 'haut', nom: 'Débardeur', prix: 0 },
  { id: 'logo', rayon: 'haut', nom: 'T-shirt Outils numériques', prix: 0 },
  { id: 'tshirt', rayon: 'haut', nom: 'T-shirt', prix: 40 },
  { id: 'manches', rayon: 'haut', nom: 'Manches longues', prix: 60 },
  { id: 'basket', rayon: 'haut', nom: 'Maillot de basket', prix: 120 },
  { id: 'foot', rayon: 'haut', nom: 'Maillot de foot', prix: 120 },
  { id: 'velo', rayon: 'haut', nom: 'Maillot de vélo', prix: 120 },
  { id: 'veste', rayon: 'haut', nom: 'Veste de sport', prix: 180 },
  { id: 'sweat', rayon: 'haut', nom: 'Sweat à capuche', prix: 250 },
  { id: 'short', rayon: 'bas', nom: 'Short', prix: 0 },
  { id: 'legging', rayon: 'bas', nom: 'Legging', prix: 60 },
  { id: 'jogging', rayon: 'bas', nom: 'Jogging', prix: 80 },
  { id: 'shortbasket', rayon: 'bas', nom: 'Short de basket', prix: 100 },
  { id: 'noires', rayon: 'pieds', nom: 'Chaussures noires', prix: 0, fixe: true },
  { id: 'blanches', rayon: 'pieds', nom: 'Chaussures blanches', prix: 60, fixe: true },
  { id: 'couleur', rayon: 'pieds', nom: 'Chaussures colorées', prix: 80 },
  { id: 'montantes', rayon: 'pieds', nom: 'Montantes de basket', prix: 150 },
  { id: 'argentees', rayon: 'pieds', nom: 'Chaussures argentées', prix: 0, fixe: true, trophee: 'seances-50' },
  { id: 'bandeau', rayon: 'acc', nom: 'Bandeau', prix: 60, place: 'tete' },
  { id: 'casquette', rayon: 'acc', nom: 'Casquette', prix: 80, place: 'tete' },
  { id: 'bonnet', rayon: 'acc', nom: 'Bonnet', prix: 80, place: 'tete' },
  { id: 'montre', rayon: 'acc', nom: 'Montre', prix: 100 },
  { id: 'gants', rayon: 'acc', nom: 'Gants', prix: 100 },
  { id: 'lunettes', rayon: 'acc', nom: 'Lunettes de soleil', prix: 150, fixe: true },
  { id: 'sac', rayon: 'acc', nom: 'Sac à dos', prix: 200, place: 'taille' },
  { id: 'casque', rayon: 'acc', nom: 'Casque audio', prix: 200, place: 'tete' },
  { id: 'ceinture', rayon: 'acc', nom: 'Ceinture de force', prix: 250, place: 'taille' },
  { id: 'laurier', rayon: 'acc', nom: 'Couronne de laurier', prix: 0, place: 'tete', fixe: true, trophee: 'ans-1' },
  { id: 'gourde', rayon: 'materiel', nom: 'Gourde', prix: 40, fixe: true },
  { id: 'serviette', rayon: 'materiel', nom: 'Serviette', prix: 40, fixe: true },
  { id: 'ballon', rayon: 'materiel', nom: 'Ballon', prix: 100, fixe: true },
  { id: 'sacsport', rayon: 'materiel', nom: 'Sac de sport', prix: 120, fixe: true },
  { id: 'canne', rayon: 'materiel', nom: 'Canne de unihockey', prix: 150, fixe: true },
  { id: 'raquettes', rayon: 'materiel', nom: 'Raquettes', prix: 200, fixe: true },
  { id: 'disques', rayon: 'materiel', nom: 'Disques colorés', prix: 200, fixe: true },
  { id: 'bicyclette', rayon: 'materiel', nom: 'Vélo de course', prix: 400, fixe: true },
  { id: 'ballonor', rayon: 'materiel', nom: 'Ballon doré', prix: 0, fixe: true, trophee: 'sport-100' },
  { id: 'veloor', rayon: 'materiel', nom: 'Vélo doré', prix: 0, fixe: true, trophee: 'sport-100' },
  { id: 'pouce', rayon: 'pose', nom: 'Pouce levé', prix: 150, fixe: true },
  { id: 'croises', rayon: 'pose', nom: 'Bras croisés', prix: 150, fixe: true },
  { id: 'biceps', rayon: 'pose', nom: 'Biceps', prix: 200, fixe: true },
  { id: 'victoire', rayon: 'pose', nom: 'Victoire', prix: 250, fixe: true },
  { id: 'selfie', rayon: 'pose', nom: 'Selfie', prix: 300, fixe: true },
  { id: 'jongle', rayon: 'pose', nom: 'Ballon sur le doigt', prix: 500, fixe: true },
  { id: 'bullecouleur', rayon: 'bulle', nom: 'Couleur', prix: 100 },
  { id: 'bullecontour', rayon: 'bulle', nom: 'Contour', prix: 200, fixe: true },
  { id: 'bullesymbole', rayon: 'bulle', nom: 'Symbole', prix: 300, fixe: true },
  { id: 'bulleor', rayon: 'bulle', nom: 'Contour doré', prix: 1000, fixe: true },
  { id: 'bulleflamme', rayon: 'bulle', nom: 'Flamme', prix: 0, fixe: true, trophee: 'semaines-12' },
]
export const article = (id: string) => ARTICLES.find((x) => x.id === id)
/** Le trophée qui ouvre la couleur « or », pour tous les habits. */
export const TROPHEE_OR = 'seances-100'

/* ---- Mon personnage : gratuit, et modifiable quand on veut ---- */
export const TEINTS = 10
export const TEINTES = { noir: 'Noir', chatain: 'Châtain', brun: 'Brun', roux: 'Roux', blond: 'Blond', platine: 'Platine', gris: 'Gris', turquoise: 'Turquoise' } as const
export type Teinte = keyof typeof TEINTES
export const COIFFURES = {
  homme: { court: 'Court', brosse: 'En brosse', meche: 'Mèche', rase: 'Rasé', afro: 'Bouclé', chignon: 'Chignon' },
  femme: { queue: 'Queue de cheval', long: 'Long', chignon: 'Chignon', tresse: 'Tresse', carre: 'Carré', frange: 'Frange', court: 'Court', afro: 'Bouclé' },
} as const
export const SYMBOLES = ['etoile', 'eclair', 'coeur', 'montagne', 'fusee', 'couronne'] as const

export type Choix = { id: string; c: Couleur }
/** Ce qu'on porte et ce qu'on montre. cheveux : '' = la première coiffure du personnage. symbole : '' = aucun. */
export type Tenue = {
  peau: number; cheveux: string; teinte: Teinte
  haut: Choix; bas: Choix; pieds: Choix; acc: Choix[]
  materiel: string[]; pose: string
  bulle: { c: Couleur | null; contour: '' | 'simple' | 'or'; symbole: string }
}
export const TENUE: Tenue = { peau: 3, cheveux: '', teinte: 'chatain', haut: { id: 'debardeur', c: 'turquoise' }, bas: { id: 'short', c: 'noir' }, pieds: { id: 'noires', c: 'noir' }, acc: [], materiel: [], pose: '', bulle: { c: null, contour: '', symbole: '' } }

/** Le prix payé est gardé : changer un prix plus tard ne touche pas aux achats déjà faits. */
export type Achat = { id: string; prix: number; le: number }
/** v : 2 depuis la version 2.12. Les achats de l'ancienne salle (objets, couleurs) sont oubliés, donc leurs points reviennent. */
export type Boutique = { v: 2; achats: Achat[]; tenue: Tenue }
export const BOUTIQUE_VIDE: Boutique = { v: 2, achats: [], tenue: TENUE }

export const solde = (h: SeanceFaite[], b: Boutique) => Math.max(0, totalGagne(h) - b.achats.reduce((n, a) => n + a.prix, 0))
/** gagnes : les identifiants des trophées gagnés, pour ce qui ne s'achète pas. */
export const possede = (b: Boutique, x: Article, gagnes: ReadonlySet<string>) => (x.trophee ? gagnes.has(x.trophee) : x.prix === 0 || b.achats.some((a) => a.id === x.id))

/** Porter ou enlever. Une seule chose par place ; un haut, un bas et des chaussures restent toujours. */
export function porter(t: Tenue, x: Article, c?: Couleur, oter = false): Tenue {
  if (x.rayon === 'haut' || x.rayon === 'bas' || x.rayon === 'pieds') return { ...t, [x.rayon]: { id: x.id, c: c ?? (t[x.rayon].id === x.id ? t[x.rayon].c : COULEUR[x.id] ?? t[x.rayon].c) } }
  if (x.rayon === 'acc') {
    const reste = t.acc.filter((a) => a.id !== x.id && !(x.place && article(a.id)?.place === x.place)), avant = t.acc.find((a) => a.id === x.id)
    return { ...t, acc: oter ? reste : [...reste, { id: x.id, c: c ?? avant?.c ?? COULEUR[x.id] ?? 'turquoise' }] }
  }
  if (x.rayon === 'materiel') return { ...t, materiel: [...t.materiel.filter((m) => m !== x.id), ...(oter ? [] : [x.id])] }
  if (x.rayon === 'pose') return { ...t, pose: oter ? '' : x.id }
  const b = t.bulle
  return { ...t, bulle: x.id === 'bullecouleur' ? { ...b, c: oter ? null : c ?? b.c ?? 'turquoise' } : x.id === 'bullecontour' ? { ...b, contour: oter ? '' : 'simple' } : x.id === 'bulleor' ? { ...b, contour: oter ? '' : 'or' } : { ...b, symbole: oter ? '' : x.id === 'bulleflamme' ? 'flamme' : b.symbole && b.symbole !== 'flamme' ? b.symbole : SYMBOLES[0] } }
}
/** La couleur de départ d'un article, celle où il est le plus joli. */
const COULEUR: Record<string, Couleur> = { debardeur: 'turquoise', logo: 'noir', tshirt: 'turquoise', manches: 'violet', basket: 'rouge', foot: 'marine', velo: 'jaune', veste: 'marine', sweat: 'violet', short: 'noir', legging: 'noir', jogging: 'marine', shortbasket: 'rouge', couleur: 'turquoise', montantes: 'rouge', bandeau: 'rouge', casquette: 'marine', bonnet: 'jaune', montre: 'noir', gants: 'noir', sac: 'turquoise', casque: 'rouge', ceinture: 'noir' }
export function porte(t: Tenue, x: Article): boolean {
  if (x.rayon === 'haut' || x.rayon === 'bas' || x.rayon === 'pieds') return t[x.rayon].id === x.id
  if (x.rayon === 'acc') return t.acc.some((a) => a.id === x.id)
  if (x.rayon === 'materiel') return t.materiel.includes(x.id)
  if (x.rayon === 'pose') return t.pose === x.id
  return x.id === 'bullecouleur' ? !!t.bulle.c : x.id === 'bullecontour' ? t.bulle.contour === 'simple' : x.id === 'bulleor' ? t.bulle.contour === 'or' : x.id === 'bulleflamme' ? t.bulle.symbole === 'flamme' : !!t.bulle.symbole && t.bulle.symbole !== 'flamme'
}
export const couleurDe = (t: Tenue, x: Article): Couleur => (x.rayon === 'haut' || x.rayon === 'bas' || x.rayon === 'pieds' ? (t[x.rayon].id === x.id ? t[x.rayon].c : COULEUR[x.id] ?? 'noir') : x.rayon === 'bulle' ? t.bulle.c ?? 'turquoise' : t.acc.find((a) => a.id === x.id)?.c ?? COULEUR[x.id] ?? 'turquoise')

/** Achète. Sans assez de points, ou déjà à soi : rien ne change. L’article acheté est porté tout de suite. */
export function acheter(b: Boutique, x: Article, h: SeanceFaite[], t: number): Boutique {
  if (x.trophee || !x.prix || b.achats.some((a) => a.id === x.id) || solde(h, b) < x.prix) return b
  return { ...b, achats: [...b.achats, { id: x.id, prix: x.prix, le: t }], tenue: porter(b.tenue, x) }
}
/** Ce qu'on a le droit de porter : seuls les articles acquis sont conservés. */
export function permise(b: Boutique, gagnes: ReadonlySet<string>, t: Tenue = b.tenue): Tenue {
  const ok = (id: string, r: Rayon) => { const x = article(id); return !!x && x.rayon === r && possede(b, x, gagnes) }
  const c = (x: Choix, d: Choix): Choix => (x.c === 'or' && !gagnes.has(TROPHEE_OR) ? { id: x.id, c: d.c } : x)
  const u = t.bulle, a = (id: string) => ok(id, 'bulle')
  return {
    ...t, haut: ok(t.haut.id, 'haut') ? c(t.haut, TENUE.haut) : TENUE.haut, bas: ok(t.bas.id, 'bas') ? c(t.bas, TENUE.bas) : TENUE.bas, pieds: ok(t.pieds.id, 'pieds') ? c(t.pieds, TENUE.pieds) : TENUE.pieds,
    acc: t.acc.filter((x) => ok(x.id, 'acc')).map((x) => c(x, { id: '', c: 'turquoise' })), materiel: t.materiel.filter((x) => ok(x, 'materiel')), pose: ok(t.pose, 'pose') ? t.pose : '',
    bulle: { c: u.c && a('bullecouleur') && (u.c !== 'or' || gagnes.has(TROPHEE_OR)) ? u.c : null, contour: u.contour === 'or' ? (a('bulleor') ? 'or' : '') : u.contour === 'simple' ? (a('bullecontour') ? 'simple' : '') : '', symbole: u.symbole === 'flamme' ? (a('bulleflamme') ? 'flamme' : '') : u.symbole && a('bullesymbole') ? u.symbole : '' },
  }
}

/** Restaurer une sauvegarde n'enlève jamais un achat : les deux listes s'additionnent. */
export const reunir = (a: Boutique, b: Boutique): Boutique => ({ ...b, achats: [...b.achats, ...a.achats.filter((x) => !b.achats.some((y) => y.id === x.id))] })

const estCouleur = (x: unknown): x is Couleur => x === 'or' || (typeof x === 'string' && Object.hasOwn(COULEURS, x))
/** Une tenue abîmée ou d'une version plus récente se complète avec celle de départ : on ne perd jamais un achat pour ça. */
export function lireTenue(x: unknown): Tenue {
  const t = (x && typeof x === 'object' ? x : {}) as Tenue
  const un = (y: Choix | undefined, r: Rayon, d: Choix): Choix => (y && article(y.id)?.rayon === r ? { id: y.id, c: estCouleur(y.c) ? y.c : d.c } : d)
  const l = (y: unknown): unknown[] => (Array.isArray(y) ? y : []), u = t.bulle ?? TENUE.bulle
  return {
    peau: Number.isInteger(t.peau) && t.peau >= 0 && t.peau < TEINTS ? t.peau : TENUE.peau,
    cheveux: typeof t.cheveux === 'string' && (Object.hasOwn(COIFFURES.homme, t.cheveux) || Object.hasOwn(COIFFURES.femme, t.cheveux)) ? t.cheveux : '',
    teinte: typeof t.teinte === 'string' && Object.hasOwn(TEINTES, t.teinte) ? t.teinte : TENUE.teinte,
    haut: un(t.haut, 'haut', TENUE.haut), bas: un(t.bas, 'bas', TENUE.bas), pieds: un(t.pieds, 'pieds', TENUE.pieds),
    acc: (l(t.acc) as Choix[]).filter((y) => y && article(y.id)?.rayon === 'acc').map((y) => un(y, 'acc', { id: y.id, c: 'turquoise' })),
    materiel: [...new Set((l(t.materiel) as string[]).filter((y) => article(y)?.rayon === 'materiel'))],
    pose: article(t.pose)?.rayon === 'pose' ? t.pose : '',
    bulle: { c: estCouleur(u.c) ? u.c : null, contour: u.contour === 'simple' || u.contour === 'or' ? u.contour : '', symbole: u.symbole === 'flamme' || (SYMBOLES as readonly string[]).includes(u.symbole) ? u.symbole : '' },
  }
}
export function lireBoutique(x: unknown): Boutique | null {
  if (x == null) return BOUTIQUE_VIDE
  const b = x as Boutique
  if (typeof b !== 'object' || !Array.isArray(b.achats)) return null
  const achats: Achat[] = []
  for (const a of b.achats) {
    if (!a || typeof a.id !== 'string' || !/^[a-z-]{1,40}$/.test(a.id) || !(Number.isFinite(a.prix) && a.prix >= 0) || !Number.isFinite(a.le)) return null
    if (!achats.some((y) => y.id === a.id)) achats.push({ id: a.id, prix: a.prix, le: a.le })
  }
  // la boutique d'avant la version 2.12 : ses achats sont oubliés
  return b.v === 2 ? { v: 2, achats, tenue: lireTenue(b.tenue) } : BOUTIQUE_VIDE
}
