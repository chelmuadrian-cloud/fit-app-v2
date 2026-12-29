import { describe, expect, it } from 'vitest'
import { catalogue, depuisPerso, EXERCICES, possible } from './exercices'
import { DUREES, JOURS, MACHINES, MATERIEL, NIVEAUX, OBJECTIFS, type Profil } from './profil'
import { changerLigne, creerProgramme, deplacer, dupliquer, duree, enleverLigne, equivalents, lieuDe, lireProgramme, musclesOublies, nouvelleLigne, programmeVide, texteLigne, texteRepos, toutRegler } from './programme'

const cat = catalogue()
/** les espaces insécables évitent une coupure de ligne entre un nombre et son unité */
const normal = (x: string) => x.replaceAll('\u00a0', ' ')
const base: Profil = { objectif: 'muscle', niveau: 'moyen', lieu: 'salle', materiel: [], jours: 3, duree: 60, personnage: 'homme', cibles: [] }
const noms = (p: Partial<Profil>) => creerProgramme({ ...base, ...p }, cat).seances.map((s) => s.nom)

describe('programme proposé', () => {
  it('choisit les séances selon les jours, le niveau et l’objectif', () => {
    expect(noms({ jours: 2 })).toEqual(['Corps entier A', 'Corps entier B'])
    expect(noms({ jours: 3 })).toEqual(['Pousser', 'Tirer', 'Jambes'])
    expect(noms({ jours: 3, niveau: 'debutant' })).toEqual(['Corps entier A', 'Corps entier B', 'Corps entier C'])
    expect(noms({ jours: 4 })).toEqual(['Haut du corps 1', 'Bas du corps 1', 'Haut du corps 2', 'Bas du corps 2'])
    expect(noms({ jours: 5 })).toEqual(['Pousser', 'Tirer', 'Jambes', 'Haut du corps', 'Bas du corps'])
    expect(noms({ jours: 6 })).toHaveLength(6)
    expect(noms({ objectif: 'hyrox' })).toEqual(['Corps entier A', 'Course et ateliers', 'Corps entier B'])
  })

  it('reste possible, lisible et dans le temps pour tous les profils', () => {
    // toutes les combinaisons de petit matériel, puis chaque machine seule et toutes ensemble
    const tout = Object.keys(MATERIEL) as Profil['materiel']
    const M = tout.filter((m) => m !== 'corde' && !MACHINES.includes(m))
    const plus = [['corde'], ...MACHINES.map((m) => [m]), tout] as Profil['materiel'][]
    for (const objectif of Object.keys(OBJECTIFS) as Profil['objectif'][])
      for (const niveau of Object.keys(NIVEAUX) as Profil['niveau'][])
        for (let b = -1; b < 2 ** M.length + plus.length; b++)
          for (const jours of JOURS)
            for (const d of DUREES) {
              const p: Profil = { ...base, objectif, niveau, jours, duree: d, lieu: b < 0 ? 'salle' : 'maison', materiel: b >= 2 ** M.length ? plus[b - 2 ** M.length] : M.filter((_, i) => b >= 0 && (b >> i) & 1) }
              const g = creerProgramme(p, cat)
              const ou = JSON.stringify(p)
              expect(g.seances.length, ou).toBe(jours)
              if (!lireProgramme(g, cat)) throw new Error(`illisible ${ou}`)
              for (const s of g.seances) {
                if (s.exercices.length < 2) throw new Error(`trop court ${ou}`)
                if (new Set(s.exercices.map((l) => l.exercice)).size !== s.exercices.length) throw new Error(`doublon ${ou}`)
                if (s.exercices.some((l) => !possible(cat.get(l.exercice)!, p))) throw new Error(`matériel ${ou}`)
                if (s.exercices.length > 2 && duree(s, cat) > d * 66) throw new Error(`trop long ${ou}`)
              }
            }
  }, 30_000)

  it('applique séries, répétitions et repos de l’objectif', () => {
    const dev = cat.get('developpe')!, curl = cat.get('curl')!
    expect(nouvelleLigne(dev, { objectif: 'force', niveau: 'avance' })).toMatchObject({ series: 4, min: 4, max: 6, repos: 180 })
    expect(nouvelleLigne(curl, { objectif: 'muscle', niveau: 'debutant' })).toMatchObject({ series: 2, min: 10, max: 15, repos: 75 })
    expect(nouvelleLigne(cat.get('pompes')!, { objectif: 'force', niveau: 'moyen' })).toMatchObject({ min: 8, max: 15 })
    expect(nouvelleLigne(cat.get('gainage')!, base)).toMatchObject({ min: 30, max: 45 })
  })
})

describe('modifications', () => {
  const p = creerProgramme(base, cat)
  const s = p.seances[0], l = s.exercices[0]
  it('change une ligne sans toucher au reste ni à l’original', () => {
    const avant = structuredClone(p)
    const q = changerLigne(p, s.id, l.id, { repos: 200 })
    expect(q.seances[0].exercices[0].repos).toBe(200)
    expect(q.seances[1]).toBe(p.seances[1])
    expect(enleverLigne(p, s.id, l.id).seances[0].exercices).toHaveLength(s.exercices.length - 1)
    expect(p).toEqual(avant)
  })
  it('déplace', () => {
    expect(deplacer(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(deplacer(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
  })
  it('règle tout le programme sans toucher aux durées', () => {
    const r = { series: 5, min: 6, max: 8, repos: 100 }
    const q = toutRegler(p, cat, { gros: r, petit: r })
    for (const x of q.seances.flatMap((y) => y.exercices)) {
      expect(x.series).toBe(5)
      expect([x.min, x.max]).toEqual(x.exercice === 'gainage' ? [30, 45] : [6, 8])
    }
  })
  it('signale les muscles oubliés, seulement s’ils sont possibles', () => {
    const vide = { id: 'p', nom: 'P', base: '', seances: [], plan: [] }
    expect(musclesOublies(vide, cat, base)).toHaveLength(10)
    expect(musclesOublies(vide, cat, { ...base, lieu: 'maison' })).not.toContain('biceps')
    expect(musclesOublies(p, cat, base)).toEqual([])
  })
  it('propose des équivalents possibles', () => {
    const e = equivalents(cat.get('developpe')!, cat, { ...base, lieu: 'maison' })
    expect(e[0].id).toBe('pompes')
  })
})

describe('catalogue', () => {
  it('a des identifiants uniques et chaque muscle a un exercice', () => {
    expect(cat.size).toBe(EXERCICES.length)
    expect(depuisPerso({ id: 'perso-1', nom: 'X', muscle: 'dos', materiel: 'elastiques', unite: 's' })).toMatchObject({ charge: false, unite: 's' })
  })
  it('écrit les réglages clairement', () => {
    expect(normal(texteLigne({ id: 'a', exercice: 'velo', series: 3, min: 180, max: 300, repos: 90 }, cat.get('velo')!))).toBe('3 × 3 à 5 min, repos 1 min 30')
    expect(normal(texteLigne({ id: 'a', exercice: 'gainage', series: 2, min: 30, max: 45, repos: 45 }, cat.get('gainage')!))).toBe('2 × 30 à 45 s, repos 45 s')
    expect(normal(texteRepos(120))).toBe('2 min')
  })
})

describe('le lieu d’un programme', () => {
  it('est celui de sa création, et ne suit pas le profil', () => {
    const p = programmeVide('P', { ...base, lieu: 'maison', materiel: ['halteres', 'barre'] })
    expect(lieuDe(p)).toBe('maison')
    expect(lieuDe(programmeVide('P', base))).toBe('salle')
    expect(lieuDe(dupliquer(p, 'Copie', 1))).toBe('maison')
  })
  it('illisible, il ne s’affiche pas', () => {
    for (const x of ['', 'muscle|moyen', 'muscle|moyen|ailleurs||3|60']) expect(lieuDe({ base: x })).toBeNull()
  })
})
