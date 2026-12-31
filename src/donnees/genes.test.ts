import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CORPS } from '../corps'
import { ALLEGER_GENE, poidsPropose, proposer } from './coach'
import { catalogue, EXERCICES, pasPoids, type Perso } from './exercices'
import { aRedemander, changerGene, cleGene, concernes, encoreLa, geneDe, lireGenes, menager, nomGene, PLACES, REDEMANDER, texteTouche, ZONES, type Gene } from './genes'
import { creerProgramme, equivalents, modeles, nouvelleLigne } from './programme'
import type { Profil } from './profil'
import { commencer, seriefinie, terminer, type SeanceFaite } from './seance'

const J = 86_400_000, T = Date.parse('2027-02-01T18:00:00Z')
const profil: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] }
const cat = catalogue([]), ex = (id: string) => cat.get(id)!
const G = (zone: Gene['zone'], evite = false, x: Partial<Gene> = {}): Gene => ({ zone, ...(ZONES[zone].cotes && { cote: 'g' as const }), evite, le: T, ...x })

describe('les zones', () => {
  it('ne nomment que des exercices du catalogue, et chacune a sa place sur les deux corps', () => {
    for (const [z, { exercices }] of Object.entries(ZONES)) for (const id of exercices) expect(cat.has(id), `${z} ${id}`).toBe(true)
    expect(PLACES).toHaveLength(19)
    for (const c of Object.values(CORPS)) expect(Object.keys(c.zones).sort()).toEqual(PLACES.map(cleGene).sort())
  })
  it('la gauche de la personne est à gauche de l’écran, et les zones ne se touchent pas', () => {
    for (const c of Object.values(CORPS)) {
      const l = PLACES.map((p) => ({ p, xy: c.zones[cleGene(p) as keyof typeof c.zones] }))
      for (const { p, xy } of l) if (p.cote) expect(xy[0] < 50, cleGene(p)).toBe(p.cote === 'g')
      const large = 300, haut = (large * c.taille[1]) / c.taille[0]
      l.forEach((a, i) => l.slice(i + 1).forEach((b) => expect(Math.hypot((a.xy[0] - b.xy[0]) / 100 * large, (a.xy[1] - b.xy[1]) / 100 * haut), `${cleGene(a.p)} ${cleGene(b.p)}`).toBeGreaterThan(44)))
    }
  })
  it('se disent en français', () => {
    expect(PLACES.map(nomGene)).toEqual(['Nuque', 'Haut du dos', 'Bas du dos', 'Épaule gauche', 'Épaule droite', 'Coude gauche', 'Coude droit', 'Poignet gauche', 'Poignet droit', 'Hanche gauche', 'Hanche droite', 'Cuisse gauche', 'Cuisse droite', 'Genou gauche', 'Genou droit', 'Mollet gauche', 'Mollet droit', 'Cheville gauche', 'Cheville droite'])
    expect(texteTouche(geneDe(ex('squat'), [G('genou', true), G('genou', true, { cote: 'd' })])!)).toBe('Genou gauche et droit\u00a0: à éviter')
    expect(texteTouche(geneDe(ex('squat'), [G('epaule'), G('genou')])!)).toBe('Épaule gauche, genou gauche\u00a0: plus léger')
    expect(texteTouche(geneDe(ex('squat'), [G('epaule'), G('genou', true)])!)).toBe('Genou gauche\u00a0: à éviter')
    expect(texteTouche(geneDe(ex('squat'), [G('epaule'), G('genou'), G('nuque')])!)).toBe('Épaule gauche, genou gauche…\u00a0: plus léger')
    expect(texteTouche(geneDe(ex('squat'), [G('genou')])!)).toBe('Genou gauche\u00a0: plus léger')
  })
})

describe('garder', () => {
  it('relit ce qui est écrit, et refuse le reste', () => {
    const l = [G('genou', true, { redemande: true }), G('nuque')]
    expect(lireGenes(JSON.parse(JSON.stringify(l)))).toEqual(l)
    expect(lireGenes(undefined)).toEqual([])
    for (const x of ['x', [null], [{ ...G('genou'), zone: 'x' }], [{ ...G('genou'), cote: undefined }], [{ ...G('nuque'), cote: 'g' }], [{ ...G('genou'), evite: 1 }], [G('genou'), G('genou', true)]]) expect(lireGenes(x), JSON.stringify(x)).toBeNull()
  })
  it('se change zone par zone, et garde la date du début', () => {
    let l = changerGene([], { zone: 'genou', cote: 'g' }, false, 5)
    l = changerGene(l, { zone: 'genou', cote: 'd' }, true, 6)
    l = changerGene(l, { zone: 'genou', cote: 'g' }, true, 9)
    expect(l).toEqual([{ zone: 'genou', cote: 'd', evite: true, le: 6 }, { zone: 'genou', cote: 'g', evite: true, le: 5 }])
    expect(changerGene(l, { zone: 'genou', cote: 'd' }, null, 9)).toHaveLength(1)
  })
  it('redemande une seule fois, après quatre semaines', () => {
    const l = [G('genou'), G('nuque', false, { le: T + J })]
    expect(aRedemander(l, T + REDEMANDER - 1)).toBeUndefined()
    expect(aRedemander(l, T + REDEMANDER)).toBe(l[0])
    const apres = encoreLa(l, l[0])
    expect(aRedemander(apres, T + REDEMANDER)).toBeUndefined()
    expect(aRedemander(apres, T + 99 * J)).toMatchObject({ zone: 'nuque' })
  })
})

describe('proposer autre chose', () => {
  it('met d’abord ce qui ménage la gêne, sans rien enlever', () => {
    for (const p of PLACES) for (const e of EXERCICES) {
      const g = [{ ...p, evite: true, le: T }], avant = equivalents(e, cat, profil), l = menager(avant, g)
      expect(l.map((x) => x.id).sort()).toEqual(avant.map((x) => x.id).sort())
      const i = l.findIndex((x) => geneDe(x, g))
      if (i >= 0) expect(l.slice(i).every((x) => geneDe(x, g))).toBe(true)
    }
    expect(menager(equivalents(ex('squat'), cat, profil), [G('genou', true)])[0].id).toBe('presse')
  })
  it('un nouveau programme évite ce qu’il faut éviter, et ne reste jamais vide', () => {
    for (const p of PLACES) for (const jours of [2, 3, 4, 5, 6] as const) for (const lieu of ['salle', 'maison'] as const) {
      const g = [{ ...p, evite: true, le: T }], q: Profil = { ...profil, jours, lieu, materiel: ['halteres', 'banc'] }
      const prog = creerProgramme(q, cat, T, [], g)
      expect(prog.seances).toHaveLength(modeles(q).length)
      for (const s of prog.seances) {
        expect(s.exercices.length, `${cleGene(p)} ${jours} ${lieu} ${s.nom}`).toBeGreaterThan(0)
        for (const l of s.exercices) expect(geneDe(ex(l.exercice), g)?.evite, l.exercice).toBeUndefined()
      }
    }
  })
  it('avec une simple gêne, préfère un exercice qui la ménage s’il y en a un', () => {
    const noms = (genes: Gene[]) => creerProgramme(profil, cat, T, [], genes).seances[0].exercices.map((l) => l.exercice)
    expect(noms([])[0]).toBe('developpe')
    expect(noms([G('epaule')])[0]).toBe('developpe-halteres')
    for (const p of PLACES) { const g = [{ ...p, evite: false, le: T }], n = (l: string[]) => l.filter((id) => geneDe(ex(id), g)).length; expect(n(noms(g)), cleGene(p)).toBeLessThanOrEqual(n(noms([]))) }
  })
  it('sans gêne, rien ne change', () => {
    const sans = (p: ReturnType<typeof creerProgramme>) => p.seances.map((s) => s.exercices.map((l) => l.exercice))
    expect(sans(creerProgramme(profil, cat, T, [], []))).toEqual(sans(creerProgramme(profil, cat, T)))
  })
  it('trouve les exercices de ses programmes, et ceux qu’on a créés par leur muscle', () => {
    const p: Perso = { id: 'perso-x', nom: 'Hack squat', muscle: 'cuisses', materiel: 'salle', unite: 'rep' }, c = catalogue([p])
    expect(geneDe(c.get('perso-x')!, [G('genou')])).toMatchObject({ evite: false })
    expect(geneDe(c.get('perso-x')!, [G('poignet')])).toBeNull()
    const prog = creerProgramme(profil, cat, T)
    expect(concernes([prog, prog], cat, [G('genou')]).length).toBe(new Set(prog.seances.flatMap((s) => s.exercices.map((l) => l.exercice)).filter((id) => ZONES.genou.exercices.has(id))).size)
  })
})

describe('alléger', () => {
  const faite = (id: string, poids: number, debut: number, n = 12): SeanceFaite => {
    const l = { ...nouvelleLigne(ex(id), profil), series: 1 }
    const e = commencer({ id: 's', nom: 'S', exercices: [l] }, cat, [], `f${debut}`, debut)
    const f = terminer(seriefinie({ ...e, poids }, [], debut + 1000), debut + 20 * 60_000)!
    return { ...f, exercices: f.exercices.map((x) => ({ ...x, series: x.series.map((s) => ({ ...s, poids, nombre: n })) })) }
  }
  const d = (historique: SeanceFaite[], genes: Gene[]) => ({ historique, genes, profil, pesees: [{ le: 1, kg: 80 }] })
  const l = { ...nouvelleLigne(ex('squat'), profil), series: 1 }
  it('20 % de moins une seule fois, puis le même poids tant que ça dure, puis la progression reprend', () => {
    expect(ALLEGER_GENE).toBe(0.2)
    const h = [faite('squat', 100, T - 3 * J)]
    // sans gêne, l'app aurait proposé 102,5
    expect(proposer(l, ex('squat'), d(h, []), T, cat)!.poids).toBe(102.5)
    const c = proposer(l, ex('squat'), d(h, [G('genou')]), T, cat)!
    expect(c).toMatchObject({ poids: 80, nombres: [l.max] })
    expect(c.texte).toBe('Genou gauche\u00a0: 80\u00a0kg au lieu de 100\u00a0kg. À ajuster.')
    const h2 = [...h, faite('squat', 82.5, T + J)]
    expect(proposer(l, ex('squat'), d(h2, [G('genou')]), T + 3 * J, cat)).toMatchObject({ poids: 82.5, texte: 'Genou gauche\u00a0: garde 82,5\u00a0kg, sans monter tant que ça gêne.' })
    expect(proposer(l, ex('squat'), d(h2, []), T + 3 * J, cat)!.poids).toBe(85)
  })
  it('à éviter : le dit, et propose quand même un poids allégé', () => {
    expect(proposer(l, ex('squat'), d([faite('squat', 100, T - 3 * J, 9)], [G('genou', true)]), T, cat)!.texte).toBe('Genou gauche\u00a0: à éviter. Sinon, 80\u00a0kg au lieu de 100\u00a0kg. À ajuster.')
  })
  it('le poids que la personne choisit elle-même n’est jamais changé', () => {
    const h = [faite('squat', 100, T - 3 * J)]
    expect(proposer({ ...l, poids: { kg: 95, le: T + 5 } }, ex('squat'), d(h, [G('genou')]), T + 9, cat)!.poids).toBe(95)
  })
  it('ne cumule pas une reprise après absence et une gêne, ni deux zones sensibles', () => {
    const proposition = (kg: number, le: number, g: Gene[]) =>
      proposer(l, ex('squat'), d([faite('squat', kg, le)], g), T + 2 * J, cat)!.poids
    expect(proposition(100, T - 35 * J, [G('genou')])).toBe(80)
    expect(proposition(80, T + J, [G('genou'), G('epaule', false, { le: T + 2 * J })])).toBe(80)
  })
  it('respecte la charge choisie avant la gêne tout en signalant la zone à éviter', () => {
    const x = { ...l, poids: { kg: 55, le: T - J } }
    const z = d([faite('squat', 60, T - 3 * J)], [G('genou', true)])
    const c = proposer(x, ex('squat'), z, T + J, cat)!
    expect(c.texte).toContain('à éviter')
    expect([c.poids, poidsPropose(x, ex('squat'), z, T + J, cat)]).toEqual([55, 55])
  })
  it('jamais plus lourd qu’avant, jamais zéro, et l’écran montre ce que la séance proposera', () => {
    for (const p of PLACES) for (const e of EXERCICES) for (const h of [[], [faite(e.id, 2.5, T - 2 * J)], [faite(e.id, 40, T - 2 * J)], [faite(e.id, 40, T + J)]]) {
      const x = nouvelleLigne(e, profil), g = [{ ...p, evite: false, le: T }], t = T + 2 * J
      const sans = proposer(x, e, d(h, []), t, cat), avec = proposer(x, e, d(h, g), t, cat)
      if (!geneDe(e, g)) { expect(avec).toEqual(sans); continue }
      if (avec?.poids != null && sans?.poids != null) expect(avec.poids).toBeLessThanOrEqual(sans.poids)
      if (avec?.poids != null) expect(avec.poids).toBeGreaterThanOrEqual(Math.min(pasPoids(e), 2.5))
      if (e.charge) {
        const s = commencer({ id: 's', nom: 'S', exercices: [x] }, cat, h, 'z', t, undefined, (y) => proposer(y, e, d(h, g), t, cat))
        expect(poidsPropose(x, e, d(h, g), t, cat), `${e.id} ${cleGene(p)}`).toBe(s.poids)
      }
    }
  })
})

it('la page dit que l’app ne remplace pas un avis médical, et quand consulter', () => {
  const page = readFileSync('src/ecrans/Genes.tsx', 'utf8')
  expect(page).toMatch(/ne remplace pas un avis médical/)
  expect(page).toMatch(/Douleur forte, après un choc.*consulte/)
})
