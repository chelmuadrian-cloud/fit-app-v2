import { expect, it } from 'vitest'
import { catalogue } from './exercices'
import { lireProgramme, type Drop, type Ligne } from './programme'
import { commencer, finPrevue, lancerGuide, lireSeanceFaite, reposFini, seriefinie, terminer, volume } from './seance'

const cat = catalogue(), debut = 1_000_000
const exercices = ['curl', 'developpe-halteres', 'elevations']
const baisses: (Drop | undefined)[] = [undefined, { baisses: 1 }, { baisses: 2 }, { baisses: 2, chaque: true }]

it.each(['libre', 'guide'] as const)('termine et relit les 432 combinaisons en mode %s', (mode) => {
  let cas = 0
  for (const taille of [1, 2, 3]) for (const series of [1, 3, 10]) for (const chauffe of [0, 1, 3]) {
    for (const drop of baisses) for (const parBras of [false, true]) for (const repetitions of [1, 2]) {
      const lignes = Array.from({ length: taille * repetitions }, (_, i): Ligne => ({
        id: 'l' + i, exercice: exercices[i % taille], series, min: 8, max: 12, repos: 90,
        poids: { kg: 20, le: debut - 1 }, ecarts: Array.from({ length: series }, (_, k) => 2 * k),
        ...(i >= taille && { place: 'p' + i }), ...(taille > 1 && { groupe: 'g' + Math.floor(i / taille), entre: 30 }),
        ...(chauffe && { echauffement: chauffe }), ...(parBras && { cote: 'bras', deux: true }), drop,
      }))
      const p = lireProgramme({ id: 'p', nom: 'Test', base: '', plan: [], seances: [{ id: 's', nom: 'A', exercices: lignes }] }, cat)!
      let e = commencer(p.seances[0], cat, [], 'test', debut, { mode, tempo: 3 }), t = debut
      for (let k = 0; k < 300 && e.phase !== 'bilan'; k++) {
        if (e.phase === 'repos') { t = e.finRepos; e = reposFini(e, t) }
        if (mode === 'guide' && e.chrono === null) e = lancerGuide(e, t)
        t = finPrevue(e) ?? t + 30_000
        e = seriefinie(e, [], t)
      }
      const contexte = JSON.stringify({ taille, series, chauffe, drop, parBras, repetitions })
      expect(e.phase, contexte).toBe('bilan')
      const finie = terminer(e, t)!, relue = lireSeanceFaite(JSON.parse(JSON.stringify(finie)))!
      expect(volume(relue), contexte).toBe(volume(finie))
      expect(relue.exercices.map((x) => x.place), contexte).toEqual(lignes.map((l) => l.place))
      for (const x of relue.exercices) {
        expect(x.echauffement?.length ?? 0, contexte).toBe(chauffe)
        expect(x.series.map((s) => [s.poids, s.baisses?.length ?? 0]), contexte).toEqual(
          Array.from({ length: series }, (_, i) => [20 + 2 * i, drop?.chaque || i === series - 1 ? drop?.baisses ?? 0 : 0]))
      }
      cas++
    }
  }
  expect(cas).toBe(432)
})
