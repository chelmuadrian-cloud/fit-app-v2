import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEPART, poidsDepart, poidsPropose, proposer } from './coach'
import { lireDonnees } from './base'
import { catalogue } from './exercices'
import { ATELIERS } from './hyrox'
import { refusCible, type Pesee } from './objectifs'
import { corrigerPesee, enleverPesee, evolution, periode, pointsPoids, texteEvolution } from './poids'
import { ageActuel, enDouceur, lireProfil, type Profil } from './profil'
import { changerLigne, creerProgramme, lireProgramme, nouvelleLigne, remplacerLigne, texteLigne, type Ligne, type Programme } from './programme'
import { creerSauvegarde, lireSauvegarde } from './sauvegarde'
import { commencer, reposFini, seriefinie, terminer, type SeanceFaite } from './seance'

const cat = catalogue([{ id: 'perso-x', nom: 'Machine', muscle: 'dos', materiel: 'salle', unite: 'rep' }])
const J = 86_400_000, T = new Date(2027, 0, 13, 10).getTime()
const profil: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] }
const ligne = (id: string, x: Partial<Ligne> = {}): Ligne => ({ id: 'l1', exercice: id, series: 3, min: 8, max: 12, repos: 60, ...x })
const seance = (l: Ligne) => ({ id: 's1', nom: 'S', exercices: [l] })
type D = { historique: SeanceFaite[]; pesees: Pesee[]; profil: Profil | null }
const vide: D = { historique: [], pesees: [], profil }
const net = (x?: string) => x?.replaceAll('\u00a0', ' ')
/** Une vraie séance, du bouton « Commencer » à la fin. Rend la fiche et le poids affiché à chaque série. */
function faire(l: Ligne, d: D, t: number, nombre?: number) {
  let e = commencer(seance(l), cat, d.historique, `f${t}`, t, undefined, (x) => proposer(x, cat.get(x.exercice)!, d, t, cat)), m = t
  const vus: (number | null)[] = []
  while (e.phase !== 'bilan') {
    m += 200_000
    if (e.phase === 'repos') { e = reposFini(e, m); continue }
    vus.push(e.poids)
    e = seriefinie({ ...e, ...(nombre && { nombre }) }, d.historique, m)
  }
  return { vus, f: { ...terminer(e, m)!, ressenti: 'juste' as const } }
}

describe('le poids choisi dans le programme', () => {
  const choisi = (kg: number, le: number, x: Partial<Ligne> = {}) => ligne('developpe', { poids: { kg, le }, ...x })
  it('sert à la première séance, puis la progression prend la suite', () => {
    const l = choisi(40, T)
    const un = faire(l, vide, T + J, 12)
    expect(un.vus).toEqual([40, 40, 40])
    const d = { ...vide, historique: [un.f] }
    expect(faire(l, d, T + 3 * J).vus).toEqual([42.5, 42.5, 42.5])
  })
  it('l’emporte s’il a été changé depuis la dernière séance', () => {
    const d = { ...vide, historique: [faire(ligne('developpe', { poids: { kg: 3, le: T } }), vide, T + J).f] }
    const l = choisi(40, T + 2 * J)
    expect(faire(l, d, T + 3 * J).vus).toEqual([40, 40, 40])
    expect(net(proposer(l, cat.get('developpe')!, d, T + 3 * J, cat)!.texte)).toBe('Tu as choisi 40 kg. Dernière fois : 3 kg.')
    // enlevé : l'app propose à nouveau le sien
    expect(faire({ ...l, poids: undefined }, d, T + 3 * J).vus[0]).toBe(3)
  })
  it('remplace aussi une charge officielle Hyrox, qui revient si on l’enlève', () => {
    const l = ligne('sled-push', { kg: 152, min: 25, max: 25, series: 1 })
    expect(faire(l, vide, T).vus).toEqual([152])
    expect(faire({ ...l, poids: { kg: 80, le: T } }, vide, T + 1).vus).toEqual([80])
  })
  it('n’existe pas sans poids à ajouter', () => {
    for (const id of ['pompes', 'tractions', 'course', 'gainage']) {
      expect(poidsPropose(ligne(id, { poids: { kg: 20, le: T } }), cat.get(id)!, { ...vide, pesees: [{ le: T, kg: 70 }] }, T, cat), id).toBeNull()
    }
  })
  it('l’écran du programme montre exactement ce que la séance proposera', () => {
    const passes: [string, D][] = [['rien', vide], ['pesée', { ...vide, pesees: [{ le: T, kg: 70 }] }]]
    for (const [id, e] of cat) {
      if (!e.charge) continue
      const u = { min: e.fixe?.[0] ?? 8, max: e.fixe?.[1] ?? 12 }
      const h = faire(ligne(id, { ...u, poids: { kg: 12, le: T } }), vide, T + J).f
      for (const [nom, d] of [...passes, ['passé', { ...vide, historique: [h] }] as [string, D]]) {
        for (const l of [ligne(id, u), ligne(id, { ...u, poids: { kg: 30, le: T + 2 * J } }), ligne(id, { ...u, poids: { kg: 30, le: T } }), ...(ATELIERS.some((a) => a.id === id && a.kg) ? [ligne(id, { ...u, kg: 50 })] : [])]) {
          expect(poidsPropose(l, e, d, T + 3 * J, cat), `${id}, ${nom}`).toBe(faire(l, d, T + 3 * J).vus[0])
        }
      }
    }
  })
  it('se lit dans la liste', () => {
    const l = ligne('developpe')
    expect(net(texteLigne(l, cat.get('developpe')!, 42.5))).toBe('3 × 8 à 12, 42,5 kg, repos 1 min')
    expect(net(texteLigne(l, cat.get('developpe')!))).toBe('3 × 8 à 12, repos 1 min')
    const h = ligne('farmers', { kg: 24, min: 50, max: 50 })
    expect(net(texteLigne(h, cat.get('farmers')!, 24))).toBe('3 × 50 m à 2 × 24 kg, repos 1 min')
    expect(net(texteLigne(h, cat.get('farmers')!, 16))).toBe('3 × 50 m, 2 × 16 kg, repos 1 min')
  })
  it('se garde et se relit, et une valeur impossible est refusée', () => {
    const p: Programme = { id: 'a', nom: 'P', base: '', plan: [], seances: [seance(choisi(42.5, T))] }
    expect(lireProgramme(p, cat)).toEqual(p)
    expect(lireProgramme(changerLigne(p, 's1', 'l1', { poids: undefined }), cat)!.seances[0].exercices[0]).toEqual(ligne('developpe'))
    for (const poids of [{ kg: -1, le: T }, { kg: 2000, le: T }, { kg: 20 }, 20, null]) expect(lireProgramme({ ...p, seances: [seance({ ...ligne('developpe'), poids } as Ligne)] }, cat)).toBeNull()
  })
  it('ne suit pas un autre exercice mis à la place, pas plus que la charge officielle', () => {
    const p: Programme = { id: 'a', nom: 'P', base: '', plan: [], seances: [{ ...seance(ligne('sled-push', { kg: 152, poids: { kg: 90, le: T } })), exercices: [ligne('sled-push', { kg: 152, poids: { kg: 90, le: T } }), ligne('developpe', { id: 'l2', poids: { kg: 40, le: T } })] }] }
    const [a, b] = remplacerLigne(p, 's1', 'l1', { exercice: 'squat-halteres' }).seances[0].exercices
    expect(a).toEqual(ligne('squat-halteres'))
    expect(b.poids).toEqual({ kg: 40, le: T })
    // un programme déjà abîmé par une ancienne version se répare à la lecture ; un vrai atelier garde sa charge
    const abime = { ...p, seances: [{ ...p.seances[0], exercices: [ligne('squat-halteres', { kg: 152 }), ligne('sled-push', { id: 'l2', kg: 152 })] }] }
    expect(lireProgramme(abime, cat)!.seances[0].exercices.map((l) => l.kg)).toEqual([undefined, 152])
  })
})

describe('le premier poids, selon le poids du corps', () => {
  const pese = (kg: number, x: Partial<Profil> = {}): D => ({ ...vide, pesees: [{ le: T, kg }], profil: { ...profil, ...x } })
  const kg = (id: string, d: D) => poidsDepart(cat.get(id)!, d, T)?.kg ?? null
  it('montre sa formule, arrondit vers le bas, et attend une confirmation', () => {
    const c = proposer(ligne('developpe'), cat.get('developpe')!, pese(70.5), T, cat)!
    expect(c).toMatchObject({ poids: 20, depart: true, nombres: [8, 8, 8] })
    expect(net(c.texte)).toBe('Départ prudent : 20 kg avec la barre (30 % de 70,5 kg). À ajuster.')
    expect(net(proposer(ligne('curl'), cat.get('curl')!, pese(70), T, cat)!.texte)).toMatch(/4 kg par haltère \(6 % de 70 kg\)/)
  })
  it('compte 80 kg au plus, et part plus léger avant 18 ans et dès 65 ans', () => {
    expect(kg('squat', pese(80))).toBe(27.5)
    expect(kg('squat', pese(140))).toBe(27.5)
    for (const [ans, attendu] of [[17, 17.5], [18, 27.5], [64, 27.5], [65, 17.5]]) expect(kg('squat', pese(80, { age: { ans, le: T } })), `${ans} ans`).toBe(attendu)
  })
  it('sans pesée, ou après une première séance, ne dit rien', () => {
    expect(kg('squat', vide)).toBeNull()
    const d = pese(70)
    expect(proposer(ligne('squat'), cat.get('squat')!, { ...d, historique: [faire(ligne('squat', { poids: { kg: 60, le: T - 9 * J } }), vide, T - 8 * J).f] }, T, cat)?.depart).toBeUndefined()
  })
  it('chaque part appartient à un exercice qui se charge, et reste prudente', () => {
    for (const [id, part] of Object.entries(DEPART)) {
      expect(cat.get(id)?.charge, id).toBe(true)
      expect(cat.get(id)!.unite, id).toBe('rep')
      expect(part, id).toBeLessThanOrEqual(id === 'presse' ? 0.7 : 0.4)
    }
  })
})

describe('l’âge et la taille', () => {
  it('l’âge avance tout seul', () => {
    const p = { age: { ans: 35, le: new Date(2026, 11, 28).getTime() } }
    expect([new Date(2027, 11, 27), new Date(2027, 11, 28), new Date(2030, 0, 1)].map((d) => ageActuel(p, d.getTime()))).toEqual([35, 36, 38])
    expect(ageActuel({}, T)).toBeNull()
    expect(enDouceur({}, T)).toBe(false)
  })
  it('restent facultatifs, et une valeur impossible est refusée', () => {
    expect(lireProfil(profil)).toEqual(profil)
    const plein = { ...profil, age: { ans: 35, le: T }, taille: 178 }
    expect(lireProfil(plein)).toEqual(plein)
    for (const x of [{ age: { ans: 5, le: T } }, { age: 35 }, { age: { ans: 35 } }, { taille: 1.78 }, { taille: 400 }]) expect(lireProfil({ ...profil, ...x })).toBeNull()
  })
  it('avant 18 ans et dès 65 ans, un nouveau programme fait 10 à 15 répétitions, même en force', () => {
    const plages = (ans?: number) => new Set(creerProgramme({ ...profil, objectif: 'force', ...(ans && { age: { ans, le: Date.now() } }) }, cat).seances.flatMap((s) => s.exercices).filter((l) => cat.get(l.exercice)!.unite === 'rep').map((l) => `${l.min}-${l.max}`))
    expect(plages(70)).toEqual(new Set(['10-15']))
    expect(plages(16)).toEqual(new Set(['10-15']))
    expect(plages(40)).toEqual(plages())
    expect(plages(40)).toContain('4-6')
    // une durée ou une distance ne change pas
    expect(nouvelleLigne(cat.get('gainage')!, { ...profil, age: { ans: 70, le: T } }, T)).toMatchObject({ min: 30, max: 45 })
  })
  it('un objectif de poids ne descend pas trop bas pour la taille, ni avant 18 ans', () => {
    const p = { taille: 170, age: { ans: 30, le: T } }
    expect(net(refusCible('poids', 53, 56, p, T)!)).toBe('Pour 170 cm, ne vise pas moins de 54 kg (repère de l’OMS).')
    expect(refusCible('poids', 54, 56, p, T)).toBeNull()
    expect(refusCible('poids', 52, 50, p, T)).toBeNull()
    expect(refusCible('poids', 68, 70, { age: { ans: 16, le: T } }, T)).toMatch(/médecin/)
    expect(refusCible('poids', 72, 70, { age: { ans: 16, le: T } }, T)).toBeNull()
    expect(refusCible('poids', 68, 70)).toBeNull()
  })
})

describe('la courbe du poids', () => {
  const le = (a: number, m: number, j: number, h = 8) => new Date(a, m - 1, j, h).getTime()
  const l: Pesee[] = [[2026, 11, 30, 72], [2026, 12, 3, 71.5], [2026, 12, 17, 71], [2026, 12, 28, 70.5], [2027, 1, 3, 70.8], [2027, 1, 4, 70.2]].map(([a, m, j, kg]) => ({ le: le(a, m, j), kg }))
  const t = le(2027, 1, 13)
  it('découpe les semaines du lundi au dimanche, les mois et les années', () => {
    const s = periode('semaine', le(2027, 1, 3), 0)
    expect([new Date(s.debut).toDateString(), new Date(s.fin).toDateString()]).toEqual(['Mon Dec 28 2026', 'Mon Jan 04 2027'])
    expect(s.titre).toMatch(/28.*au.*3.*2027/)
    expect(pointsPoids(l, 'semaine', s).map((x) => x.kg)).toEqual([70.5, 70.8])
    expect(pointsPoids(l, 'mois', periode('mois', t, 1)).map((x) => x.kg)).toEqual([71.5, 71, 70.5])
    expect(periode('mois', le(2027, 3, 31), 1).titre).toBe('février 2027')
    expect(periode('annee', t, 1).titre).toBe('2026')
  })
  it('sur l’année, un point par mois : la moyenne', () => {
    expect(pointsPoids(l, 'annee', periode('annee', t, 1)).map(({ kg, n }) => [kg, n])).toEqual([[72, 1], [71, 3]])
  })
  it('aucune pesée ne manque ni ne se compte deux fois, aux changements d’heure et d’année', () => {
    const tous = Array.from({ length: 800 }, (_, i) => ({ le: new Date(2025, 5, 1 + i, i % 2 ? 0 : 23, i % 2 ? 0 : 59).getTime(), kg: 70 }))
    for (const [v, n] of [['semaine', 140], ['mois', 40], ['annee', 5]] as const) {
      expect(Array.from({ length: n }, (_, i) => pointsPoids(tous, v, periode(v, le(2027, 12, 31), i))).flat().reduce((x, p) => x + p.n, 0), v).toBe(800)
    }
  })
  it('compte le chemin depuis la dernière pesée d’avant', () => {
    expect(evolution(l, periode('mois', t, 1))).toBe(-1.5)
    expect(evolution(l, periode('annee', t, 1))).toBe(-1.5)
    expect(evolution(l, periode('mois', t, 5))).toBeNull()
    expect(evolution(l.slice(0, 1), periode('mois', t, 2))).toBeNull()
    expect([1.5, -0.5, 0].map((n) => net(texteEvolution(n)))).toEqual(['+1,5 kg', '−0,5 kg', 'stable'])
  })
  it('corrige ou enlève une pesée sans toucher aux autres', () => {
    expect(corrigerPesee(l, l[1].le, 60).map((x) => x.kg)).toEqual([72, 60, 71, 70.5, 70.8, 70.2])
    expect(enleverPesee(l, l[1].le)).toHaveLength(5)
  })
})

describe('la sauvegarde', () => {
  it('garde le poids choisi, l’âge et la taille ; les anciennes se relisent', () => {
    const p: Programme = { id: 'a', nom: 'P', base: '', plan: [], seances: [seance(ligne('developpe', { poids: { kg: 40, le: T } }))] }
    const d = lireDonnees({ profil: { ...profil, age: { ans: 35, le: T }, taille: 178 }, programme: p, pesees: [{ le: T, kg: 70.5 }] })!
    const s = creerSauvegarde(d)
    expect(s.format).toBeGreaterThanOrEqual(10)
    expect(lireSauvegarde(JSON.stringify(s))).toEqual({ sauvegarde: s })
    const { poids: _, ...sans } = p.seances[0].exercices[0]
    const vieux = lireSauvegarde(JSON.stringify({ ...s, format: 9, profil, programme: { ...p, seances: [seance(sans)] } }))
    expect(vieux).toMatchObject({ sauvegarde: { profil, programme: { seances: [{ exercices: [sans] }] } } })
  })
  it('le poids du corps n’est écrit nulle part ailleurs', () => {
    expect(readFileSync('src/ecrans/Trophees.tsx', 'utf8')).not.toMatch(/pesees/)
  })
})
