import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { devant, MACHINES, MONDE, placer, projeter, rectDe, teteDe, type Quelquun } from './carte'
import type { SeanceVue, Vitrine } from './vitrine'

const T = new Date(2026, 11, 28, 20).getTime()
const v = (lieu: string | null, geste = '', dernier: string | null = '2026-12-28', exos: string[] = [], pose = ''): Vitrine => ({
  v: 1, look: { perso: 'h', peau: 3, cheveux: '', teinte: 'brun', haut: 'debardeur', chaut: 'noir', bas: 'short', cbas: 'noir', pieds: 'noires', cpieds: 'noir', acc: [] }, pose, materiel: [], bulle: { c: null, contour: '', symbole: '' },
  carte: lieu ? { lieu, geste } : null, dernier, seances: exos.length ? [{ cle: 'a', quoi: 'salle', exos: exos.map((x): [string, number] => [x, 3]) } satisfies SeanceVue] : [], etoiles: 1, total: 1, trophees: [],
})
const g = (id: string, vitrine: Vitrine, moi?: true): Quelquun => ({ id, nom: id, vitrine, ...(moi && { moi }) })
const ou = (l: Quelquun[]) => Object.fromEntries(placer(l, T).map((q) => [q.id, `${q.place.id}:${q.geste}`]))

describe('chacun à sa place sur la carte', () => {
  it('sur sa machine, sur son terrain, ou sur le plateau', () => {
    expect(ou([g('a', v('salle', 'tirh')), g('b', v('basket')), g('c', v('course')), g('d', v('salle', 'curl')), g('e', v('raquettes')), g('f', v('salle', 'gain4'))])).toEqual({
      a: 'tirh-1:tirh', b: 'basket-1:dribble', c: 'course-1:run', d: 'plateau-1:curl', e: 'raquettes-1:raquettes', f: 'sol-1:gain4',
    })
  })
  it('machine prise : l’exercice d’avant, sinon une place libre', () => {
    const x = ou([g('a', v('salle', 'tirh')), g('b', v('salle', 'tirh', '2026-12-27', ['squat', 'presse', 'tirage-horizontal'])), g('c', v('salle', 'tirh', '2026-12-26', ['tirage-horizontal']))])
    expect(x).toEqual({ a: 'tirh-1:tirh', b: 'press-1:press', c: 'plateau-1:droit' })
  })
  it('moi d’abord, puis le plus récent', () => {
    expect(ou([g('a', v('salle', 'dc', '2026-12-28')), g('moi', v('salle', 'dc', '2026-12-25'), true), g('b', v('salle', 'dc', '2026-12-27'))]).moi).toBe('dc-1:dc')
  })
  it('sept jours sans séance : le canapé, puis debout quand il est plein', () => {
    const l = Array.from({ length: 8 }, (_, i) => g(`r${i}`, v('salle', 'dc', '2026-12-21')))
    const x = placer(l, T)
    expect(x.filter((q) => q.place.assis)).toHaveLength(6)
    expect(x).toHaveLength(8)
    expect(ou([g('a', v('salle', 'dc', '2026-12-22'))])).toEqual({ a: 'dc-1:dc' })
    // sans date, on ne dit pas que quelqu'un se repose
    expect(ou([g('a', v('salle', 'dc', null))])).toEqual({ a: 'dc-1:dc' })
  })
  it('laisse de côté qui ne montre pas sa place, et ne met jamais deux personnes au même endroit', () => {
    expect(placer([g('a', v(null))], T)).toEqual([])
    const l = ['tapis', 'tirh', 'curl', 'gain4', 'fente'].flatMap((x, k) => Array.from({ length: 5 }, (_, i) => g(`${x}${i}`, v('salle', x, `2026-12-2${k + 4}`)))).concat(['basket', 'foot', 'velo'].flatMap((x) => Array.from({ length: 8 }, (_, i) => g(`${x}${i}`, v(x)))))
    const x = placer(l, T), ids = x.map((q) => q.place.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(x.length).toBeGreaterThan(40)
    expect(placer([...l].reverse(), T).map((q) => `${q.id}${q.place.id}`).sort()).toEqual(x.map((q) => `${q.id}${q.place.id}`).sort())
  })
})

describe('la carte', () => {
  it('garde tout le monde dans l’image, le plus proche devant', () => {
    for (const q of MACHINES) {
      const [x, y, l, h] = rectDe(q), t = teteDe(q, q.geste!)
      expect(x > 0 && y > 0 && x + l < MONDE.l && y + h < MONDE.h, q.id).toBe(true)
      expect(t.x > x && t.x < x + l && t.y > y && t.y < y + h, q.id).toBe(true)
    }
    expect(devant(MACHINES.find((q) => q.id === 'step-1')!)).toBeGreaterThan(devant(MACHINES.find((q) => q.id === 'tirv-1')!))
    // plus haut dans le monde, plus haut dans l'image
    expect(projeter(5, 2, 5).y).toBeLessThan(projeter(5, 0, 5).y)
  })
  it('est vue du même endroit par l’app, la 3D et l’outil qui la dessine', () => {
    const app = /VUE = \{([^}]+)\}/.exec(readFileSync('src/amis/carte.ts', 'utf8'))![1], trois = /CARTE=\{([^}]+)\}/.exec(readFileSync('public/3d/atelier.js', 'utf8'))![1], outil = /VUE = \{([^}]+)\}/.exec(readFileSync('outils/carte/rendre.py', 'utf8'))![1]
    const lire = (s: string) => Object.fromEntries([...s.replace(/'/g, '').matchAll(/(\w+):\s*(\[[^\]]+\]|-?[\d.]+)/g)].map(([, k, x]) => [k, x.replace(/\s/g, '').replace(/(^|[[,-])\./g, '$10.')]))
    for (const k of ['az', 'el', 'd', 'f', 'cible', 'W', 'H', 'x0', 'y0']) {
      expect(lire(trois)[k], k).toBe(lire(app)[k])
      expect(lire(outil)[k], k).toBe(lire(app)[k])
    }
  })
})

it('permet de centrer chacune des 60 personnes sans écraser ma place ni dévoiler une place masquée', () => {
  const gens = [g('moi', v('salle', 'droit'), true), ...Array.from({ length: 60 }, (_, i) => g('p' + i, v('salle', 'droit'))), g('masquee', v(null))]
  for (const { id } of gens) {
    const poses = placer(gens, T, id)
    expect(poses[0].id).toBe('moi')
    expect(poses.some((q) => q.id === id)).toBe(id !== 'masquee')
    expect(new Set(poses.map((q) => q.place.id)).size).toBe(poses.length)
    expect(poses.some((q) => q.id === 'masquee')).toBe(false)
  }
})
