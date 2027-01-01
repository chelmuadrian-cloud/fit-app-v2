import { describe, expect, it } from 'vitest'
import { debutJour, plusJours } from './agenda'
import { gains } from './boutique'
import { chronologie, entreDates, faitesLe } from './historique'
import { avancement, premiereReussite, suivis } from './progres'
import { dureeSeance, type SeanceFaite } from './seance'
import { butGagne, comptees, trophees } from './trophees'

const jour = new Date(2026, 11, 31, 9).getTime()
const min = 60_000
function seance(id: string, debut: number, poids = 70): SeanceFaite {
  return {
    id, seance: 's', nom: 'Salle', debut, fin: debut + 20 * min, ressenti: null,
    exercices: [{ exercice: 'squat', nom: 'Squat', unite: 'rep',
      series: [5, 10, 15].map((n) => ({ poids, nombre: 6, le: debut + n * min })) }],
  }
}

describe('PERF-04 — index de l’historique', () => {
  it.each([new Date(2026, 2, 29), new Date(2026, 9, 25), new Date(2026, 11, 31)])('respecte les deux minuits autour du %s', (date) => {
    const debut = date.getTime(), fin = plusJours(debut, 1)
    const h = [seance('fin', fin), seance('soir', fin - 1), seance('veille', debut - 1), seance('matin', debut)]
    const tranche = faitesLe(h, debut + 12 * 60 * min)
    expect(tranche.map((f) => f.id)).toEqual(['matin', 'soir'])
    tranche.pop()
    expect(entreDates(h, debut, fin)).toEqual([h[3], h[1]])
    expect(entreDates(h, fin, fin)).toEqual([])
    expect(chronologie(h)).toBe(chronologie(h))
    expect(h.map((f) => f.id)).toEqual(['fin', 'soir', 'veille', 'matin'])
  })

  it('garde les ex æquo dans leur ordre pour le calendrier et les départage par identifiant pour les points', () => {
    const h = [seance('z', jour), seance('a', jour)]
    expect(gains(h).get('z')!.refus).toBe('jour')
    expect(faitesLe(h, jour)).toEqual(h)
    expect(comptees(h)).toEqual([h[1]])
    comptees(h).pop()
    expect(comptees(h)).toEqual([h[1]])
  })

  it('distingue le record personnel de la première séance éligible pour chaque seuil', () => {
    const courte = seance('courte', jour, 145)
    courte.fin = jour + min
    courte.exercices[0].series = [{ poids: 145, nombre: 1, le: courte.fin }]
    const h = [seance('tard', plusJours(jour, 3), 105), courte, seance('tot', plusJours(jour, 1), 65), seance('milieu', plusJours(jour, 2), 105)]
    const but = { quoi: 'squat', valeur: 100 } as const
    expect(avancement(but, h).atteint).toBe(145)
    expect(premiereReussite(but, h)).toBe(jour)
    expect(butGagne(but, [], h, [])?.le).toBe(h[3].debut)
    expect(trophees(h, []).filter((t) => t.id.startsWith('squat-')).map((t) => t.le)).toEqual([h[2].debut, h[3].debut, null])
  })

  it('mesure séparément durée et distance, sans arrondir le seuil', () => {
    const h = [599, 601].map((nombre, i): SeanceFaite => {
      const f = seance(String(i), plusJours(jour, i))
      return { ...f, seance: 'cardio', exercices: [{ exercice: 'velo', nom: 'Vélo', unite: 's',
        series: [{ poids: null, nombre, distance: i ? 4999 : 5100, le: f.fin }] }] }
    })
    expect(premiereReussite({ quoi: 'velo-min', valeur: 10 }, h)).toBe(h[1].debut)
    expect(premiereReussite({ quoi: 'velo-km', valeur: 5 }, h)).toBe(h[0].debut)
  })

  it('invalide suivi, dates et records après correction ou changement de compte à identifiant identique', () => {
    const a = [seance('meme', jour, 95)], b = [seance('meme', plusJours(jour, 1), 70)]
    const but = { quoi: 'squat', valeur: 90 } as const
    expect(suivis(a)).toBe(suivis(a))
    expect(avancement(but, a).atteint).toBe(95)
    expect(suivis(b)[0].seances[0].volume).toBe(70 * 18)
    expect(avancement(but, b).atteint).toBe(70)
    expect(faitesLe(b, jour)).toEqual([])
    expect(premiereReussite(but, b)).toBeNull()
    expect(premiereReussite(but, a)).toBe(jour)
    expect(avancement(but, []).atteint).toBe(0)
  })

  it('réunit les répétitions d’un exercice, ses baisses et ses côtés, sans compter l’échauffement dans le volume', () => {
    const f = seance('mixte', jour, 10), e = f.exercices[0]
    e.echauffement = [{ poids: 5, nombre: 4, le: jour + min }]
    e.series[0].baisses = [{ poids: 5, nombre: 4, le: jour + 6 * min }]
    f.exercices.push({ ...e, deux: true, cote: 'bras', series: [{ poids: 7, nombre: 5, le: jour + 8 * min }] })
    expect(dureeSeance(f)).toBe(20 * min)
    const s = suivis([f])[0]
    expect(s).toMatchObject({ charge: true, deux: true, baisses: true, cotes: true })
    expect(s.seances[0]).toMatchObject({ volume: 270, total: 28, deux: true, cote: 'bras', mixte: true })
    expect(s.seances[0].series).toHaveLength(4)
  })

  it.each([100, 1500, 6500])('retrouve les mêmes dates et seuils que la recherche exhaustive sur %i séances', (n) => {
    const h = Array.from({ length: n }, (_, i) => {
      const k = i * 37 % n
      return seance(String(k), plusJours(jour, -Math.floor(k / 2)) + k % 3 * min, 50 + k % 75)
    })
    const attendu = [...h].sort((a, b) => a.debut - b.debut)
    for (const t of [jour, plusJours(jour, -7), plusJours(jour, -Math.floor(n / 3))]) {
      expect(faitesLe(h, t)).toEqual(attendu.filter((f) => debutJour(f.debut) === debutJour(t)))
    }
    for (const valeur of [60, 80, 120, 140]) {
      const premier = attendu.find((f) => f.exercices[0].series.some((s) => s.poids! >= valeur))
      expect(premiereReussite({ quoi: 'squat', valeur }, h)).toBe(premier?.debut ?? null)
    }
  })
})
