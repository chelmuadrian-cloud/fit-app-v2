import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EN_3D } from '../atelier'
import { acheter, article, ARTICLES, BOUTIQUE_VIDE, couleurDe, etoiles, gains, lireBoutique, permise, porte, porter, possede, reunir, solde, TENUE, totalGagne, TROPHEE_OR } from './boutique'
import type { SeanceFaite } from './seance'
import { trophees } from './trophees'

const MIN = 60_000
/** Lundi 5 janvier 2026 = jour 0. */
const f = (jour: number, poids: number, n = 6, x: Partial<SeanceFaite> = {}, heure = 18, pas = 4): SeanceFaite => {
  const debut = new Date(2026, 0, 5 + jour, heure).getTime()
  return {
    id: `s${jour}h${heure}`, seance: 'a', nom: 'A', debut, fin: debut + (n + 1) * pas * MIN, ressenti: null,
    exercices: [{ exercice: 'squat', nom: 'Squat', unite: 'rep', series: Array.from({ length: n }, (_, k) => ({ poids, nombre: 8, le: debut + (k + 1) * pas * MIN })) }], ...x,
  }
}
const g = (h: SeanceFaite[]) => h.map((x) => gains(h).get(x.id)!)

describe('points', () => {
  it('SPORT-06 — une séance refusée ne consomme pas le record suivant, quel que soit l’ordre d’ajout', () => {
    const a = f(0, 60), b = f(2, 65)
    for (const refusee of [f(1, 65, 2, {}, 18, 1), f(1, 70, 6, { prevu: { series: 13, jours: 3 } })]) {
      for (const h of [[a, refusee, b], [b, a, refusee], [refusee, b, a]]) {
        expect(totalGagne(h)).toBe(42)
        expect(gains(h).get(b.id)!.records).toBe(10)
      }
    }
  })
  it('SPORT-06 — seule la séance retenue pour la journée sert de référence aux points', () => {
    const depart = f(0, 60), refusee = f(1, 80, 3, {}, 9), retenue = f(1, 65, 6), suivante = f(2, 70)
    const h = [retenue, depart, suivante, refusee]
    expect(gains(h).get(refusee.id)!.refus).toBe('jour')
    expect(totalGagne(h)).toBe(totalGagne([depart, retenue, suivante]))
    expect(gains(h).get(suivante.id)!.records).toBe(10)
  })
  it('10 par séance, 1 par série, 10 par record', () => {
    expect(g([f(0, 60), f(2, 62.5), f(7, 62.5)]).map((x) => [x.seance, x.series, x.records, x.total])).toEqual([[10, 6, 0, 16], [10, 6, 10, 26], [10, 6, 0, 16]])
  })
  it('soulever plus lourd ne rapporte pas plus sans record', () => expect(g([f(0, 200)])[0].total).toBe(16))
  it('20 par semaine tenue, une seule fois', () => {
    expect(g([f(0, 60), f(2, 60), f(4, 60), f(5, 60), f(7, 60)]).map((x) => x.semaine)).toEqual([0, 0, 20, 0, 0])
    const p = { prevu: { series: 6, jours: 2 } }
    // prévoir plus de jours ensuite n'enlève pas ce qui est gagné
    expect(g([f(0, 60, 6, p), f(2, 60, 6, p), f(4, 60, 6, { prevu: { series: 6, jours: 5 } })]).map((x) => x.semaine)).toEqual([0, 20, 0])
    // dimanche et lundi ne sont pas dans la même semaine
    expect(g([f(5, 60, 6, p), f(7, 60, 6, p)]).map((x) => x.semaine)).toEqual([0, 0])
  })
  it('refuse les séances trop courtes, trop vides, ou la deuxième du jour', () => {
    expect(g([f(0, 60, 6, {}, 18, 1)])[0]).toMatchObject({ total: 0, refus: 'courte' })
    expect(g([f(0, 60, 6, { prevu: { series: 13, jours: 3 } })])[0]).toMatchObject({ total: 0, refus: 'incomplete' })
    expect(g([f(0, 60, 6, { prevu: { series: 12, jours: 3 } })])[0].refus).toBe('')
    expect(g([f(0, 60, 6, {}, 8), f(0, 60, 9, {}, 18)]).map((x) => [x.refus, x.total])).toEqual([['jour', 0], ['', 19]])
    expect(g([f(0, 60, 9, {}, 8), f(0, 60, 6, {}, 18)]).map((x) => x.refus)).toEqual(['', 'jour'])
  })
  it('une pause ne fait rien perdre et une séance de plus ne baisse jamais le total', () => {
    const h = [f(0, 60), f(2, 65), f(4, 65)]
    const t = totalGagne(h)
    for (const x of [f(60, 40), f(4, 90, 3, {}, 9), f(1, 70), f(2, 60, 12, {}, 7)]) expect(totalGagne([...h, x])).toBeGreaterThanOrEqual(t)
    expect(totalGagne([...h, f(60, 40)])).toBeGreaterThan(t)
  })
  it('étoiles', () => expect([0, 299, 300, 900, 2000, 3999, 4000].map(etoiles)).toEqual([1, 1, 2, 3, 4, 4, 5]))
})

describe('boutique', () => {
  const h = Array.from({ length: 6 }, (_, i) => f(i * 2, 60)), rien = new Set<string>()
  const un = (id: string) => article(id)!
  it('achète une seule fois, seulement avec assez de points, et porte tout de suite', () => {
    expect(acheter(BOUTIQUE_VIDE, un('tshirt'), [], 1)).toBe(BOUTIQUE_VIDE)
    const b = acheter(BOUTIQUE_VIDE, un('tshirt'), h, 1)
    expect(solde(h, b)).toBe(totalGagne(h) - 40)
    expect(b.tenue.haut).toEqual({ id: 'tshirt', c: 'turquoise' })
    expect(porter(b.tenue, un('tshirt'), 'rouge').haut.c).toBe('rouge')
    expect(acheter(b, un('tshirt'), h, 2)).toBe(b)
    // ce qui se gagne ne s'achète pas
    expect(acheter(BOUTIQUE_VIDE, un('laurier'), h, 1)).toBe(BOUTIQUE_VIDE)
  })
  it('garde un achat même si les séances sont effacées', () => {
    const b = acheter(BOUTIQUE_VIDE, un('gourde'), h, 1)
    expect(solde([], b)).toBe(0)
    expect(possede(b, un('gourde'), rien)).toBe(true)
  })
  it('seuls les articles acquis peuvent être portés', () => {
    let t = TENUE
    for (const [id, c] of [['sweat', 'jaune'], ['jogging', 'rouge'], ['montantes', 'vert'], ['casquette', 'blanc'], ['gourde'], ['selfie'], ['bullecouleur', 'rouge'], ['bulleor'], ['bulleflamme']] as [string, 'jaune'?][]) t = porter(t, un(id), c)
    expect(permise(BOUTIQUE_VIDE, rien, t)).toEqual({ ...TENUE, bulle: { c: null, contour: '', symbole: '' } })
    const b = { ...BOUTIQUE_VIDE, achats: [{ id: 'casquette', prix: 80, le: 1 }] }
    expect(permise(b, rien, t).acc).toEqual([{ id: 'casquette', c: 'blanc' }])
  })
  it('une seule chose sur la tête, et on peut enlever', () => {
    const t = porter(porter(porter(TENUE, un('casquette')), un('montre')), un('bonnet'), 'rouge')
    expect(t.acc.map((a) => a.id)).toEqual(['montre', 'bonnet'])
    expect(porter(t, un('bonnet'), undefined, true).acc.map((a) => a.id)).toEqual(['montre'])
    expect([porte(t, un('bonnet')), porte(t, un('casquette')), couleurDe(t, un('bonnet'))]).toEqual([true, false, 'rouge'])
  })
  it('les récompenses viennent des trophées : chacune désigne un trophée qui existe', () => {
    const ids = new Set(trophees([], []).map((t) => t.id))
    const cadeaux = ARTICLES.filter((x) => x.trophee)
    expect(cadeaux.map((x) => x.id)).toEqual(['argentees', 'laurier', 'ballonor', 'veloor', 'bulleflamme'])
    for (const x of cadeaux) expect(ids.has(x.trophee!), x.id).toBe(true)
    expect(ids.has(TROPHEE_OR)).toBe(true)
    const or = porter(TENUE, un('debardeur'), 'or')
    expect(permise(BOUTIQUE_VIDE, rien, or).haut.c).toBe('turquoise')
    expect(permise(BOUTIQUE_VIDE, new Set([TROPHEE_OR]), or).haut.c).toBe('or')
  })
  it('quarante articles à acheter ou à gagner, sans double', () => {
    expect(new Set(ARTICLES.map((x) => x.id)).size).toBe(ARTICLES.length)
    expect(ARTICLES.filter((x) => x.prix > 0)).toHaveLength(40)
    expect(ARTICLES.filter((x) => !x.prix && !x.trophee).map((x) => x.id)).toEqual(['debardeur', 'logo', 'short', 'noires'])
  })
  it('l’ancienne boutique est oubliée, une tenue abîmée se complète, un achat abîmé est refusé', () => {
    expect(lireBoutique(undefined)).toEqual(BOUTIQUE_VIDE)
    expect(lireBoutique({ achats: [{ id: 'cage', prix: 500, le: 1 }], haut: 'haut-rouge', bas: 'bas-noir' })).toEqual(BOUTIQUE_VIDE)
    const b = acheter(BOUTIQUE_VIDE, un('tshirt'), h, 1)
    expect(lireBoutique(JSON.parse(JSON.stringify(b)))).toEqual(b)
    expect(lireBoutique({ ...b, tenue: { peau: 99, haut: { id: 'cape' }, acc: 'x' } })).toEqual({ ...b, tenue: TENUE })
    expect(lireBoutique({ v: 2, achats: [{ id: 'gourde', prix: -5, le: 1 }] })).toBeNull()
  })
  it('réunit les achats à la restauration', () => {
    const a = acheter(BOUTIQUE_VIDE, un('gourde'), h, 1), b = acheter(BOUTIQUE_VIDE, un('tshirt'), h, 2)
    expect(reunir(a, b)).toMatchObject({ tenue: { haut: { id: 'tshirt' } }, achats: [{ id: 'tshirt' }, { id: 'gourde' }] })
  })
  it('chaque article a son image et sa forme en 3D', () => {
    const trois = ['tenue', 'vestiaire', 'exercices'].map((n) => readFileSync(`public/3d/${n}.js`, 'utf8')).join('\n')
    for (const x of ARTICLES.filter((y) => y.rayon !== 'bulle')) {
      expect(existsSync(`public/boutique/${x.id}.webp`), x.id).toBe(true)
      if (x.rayon === 'acc' || x.rayon === 'materiel') expect(trois, x.id).toMatch(new RegExp(`\\b${EN_3D[x.id] ?? x.id}[:=]`))
    }
  })
})
