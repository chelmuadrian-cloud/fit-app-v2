import { describe, expect, it } from 'vitest'
import { appliquer, VIDE } from './base'
import { ajoutIA, catalogueIA, correctionIA, dureeIA, lireReponseIA, promptIA } from './creation-ia'
import { catalogue, type Perso } from './exercices'
import { JOURS, type Profil } from './profil'
import { changerLigne, LIMITES, lireProgramme, programmeVide } from './programme'
import { creerSauvegarde, lireSauvegarde } from './sauvegarde'
import { commencer, PREFERENCES } from './seance'

const profil: Profil = { objectif: 'forme', niveau: 'debutant', lieu: 'maison', materiel: [], jours: 2, duree: 30, personnage: 'homme', cibles: [] }
const perso: Perso[] = [
  { id: 'pompes', nom: 'Mon nom privé', preference: 'favori' },
  { id: 'pont', nom: 'Autre nom privé', preference: 'ecarte' },
  { id: 'perso-prive', nom: 'Machine privée', muscle: 'dos', materiel: 'corps', unite: 'rep' },
]
const cat = catalogue(perso)
const choix = catalogueIA(profil, cat, [])
const pompes = { id: 'pompes', series: 3, repetitions: 10, repos: 60 }
const gainage = { id: 'gainage', series: 2, secondes: 30, repos: 0 }
const modele = {
  format: 'fit-programme-1', nom: 'Forme',
  seances: [{ nom: 'A', exercices: [pompes, gainage] }, { nom: 'B', exercices: [{ ...pompes, id: 'squat-corps' }] }],
}
const lire = (x: unknown) => lireReponseIA(JSON.stringify(x), profil, choix)
const nouveau = () => {
  const lu = lire(modele)
  if ('erreur' in lu) throw new Error(lu.erreur)
  return lu.programme
}

describe('prompt de création', () => {
  it('filtre localement et utilise les noms du catalogue public', () => {
    const p = { ...profil, age: { ans: 37, le: 1234567 }, taille: 189, cibles: [{ quoi: 'poids' as const, valeur: 82, depart: 87 }] }
    const texte = promptIA(p, choix, PREFERENCES)
    expect(texte).toContain('Mes favoris — pompes')
    expect(texte).toMatch(/En secondes — .*gainage/)
    expect(texte).toContain('Sans matériel')
    expect(texte).toMatch(/\bpont\b/)
    expect(texte).not.toMatch(/privé|perso-prive|developpe|1234567|189|87|douleur/i)
    expect(choix.has('squat')).toBe(false)
    expect(choix.has('perso-prive')).toBe(false)
    const salle = { ...p, lieu: 'salle' as const }
    expect(catalogueIA(salle, cat, []).has('developpe')).toBe(true)
    expect(catalogueIA(salle, cat, []).has('rowing-barre')).toBe(false)
    expect(catalogueIA({ ...salle, niveau: 'avance' }, cat, []).has('rowing-barre')).toBe(true)
    const moyen = { ...salle, niveau: 'moyen' as const }
    expect(catalogueIA(moyen, cat, []).has('squat')).toBe(true)
    expect(catalogueIA(moyen, cat, [{ zone: 'genou', cote: 'g', le: 1, evite: true }]).has('squat')).toBe(false)
    expect(promptIA(p, new Map(), PREFERENCES)).toBe('')
  })
  it.each(JOURS)('produit des exemples compatibles pour %i séances, y compris en Guidé', (jours) => {
    const p = { ...profil, jours, materiel: ['halteres' as const] }
    const liste = catalogueIA(p, cat, [])
    const texte = promptIA(p, liste, { ...PREFERENCES, mode: 'guide', tempo: 4 })
    expect(texte).toContain(`exactement ${jours} séances`)
    expect(texte).toContain('4 s par répétition')
    expect(texte).toContain('Haltères')
    const [titre, , ...exercices] = texte.slice(texte.indexOf('PROGRAMME Ma semaine')).split('\n')
    const exemple = [titre, ...Array.from({ length: jours }, (_, i) => [`SEANCE Jour ${i + 1}`, ...exercices].join('\n'))].join('\n')
    expect(lireReponseIA(exemple, p, liste)).toHaveProperty('programme')
  })
})

describe('réponse en texte simple', () => {
  const texte = 'PROGRAMME Forme\nSEANCE A\npompes 3 10 60\ngainage 2 30 0\n\nSEANCE B\nsquat-corps 3 10 60'
  it('lit un bloc de texte copié sur téléphone comme les réponses JSON précédentes', () => {
    const test = (s: string) => {
      const lu = lireReponseIA(s, profil, choix)
      if ('erreur' in lu) throw new Error(lu.erreur)
      const p = lu.programme
      expect(lireProgramme(p, cat)).toEqual(p)
      expect(p.nom).toBe('Forme')
      expect(p.plan).toEqual([])
      expect(p.seances.map((s) => s.nom)).toEqual(['A', 'B'])
      const exercices = (p: ReturnType<typeof nouveau>) => p.seances.map((s) => s.exercices.map(({ id, ...l }) => l))
      expect(exercices(p)).toEqual(exercices(nouveau()))
    }
    test(texte)
    test('```text\n' + texte.replaceAll('\n', '\r\n').replaceAll('SEANCE', 'Séance').replaceAll(' ', '\u00a0') + '\n```')
  })
  it('accepte dans une réponse un exercice compatible autrefois écarté', () => {
    expect(lireReponseIA(texte.replace('pompes', 'pont'), profil, choix)).toHaveProperty('programme')
  })
  it('ne devine pas les quantités, ne crée rien pour un bloc partiel, des charges ou du texte en trop', () => {
    for (const ligne of ['pompes 3 10', 'pompes 3 10 60 5kg', 'pompes 3 10-12 60', 'pompes 3 8 -1',
      'pompes 0 8 60', 'pompes 11 10 90', 'pompes 3 101 60', 'gainage 3 10801 60', 'pompes 3 10 601',
      'squat 3 10 90', 'curl 2 3 4', 'perso-prive 2 3 4', 'pompes 3 10 60\npompes 2 5 30', 'Voici mon bilan']) {
      expect(lireReponseIA(texte.replace('pompes 3 10 60', ligne), profil, choix)).toHaveProperty('erreur')
    }
    for (const x of [texte.split('SEANCE B')[0], texte + '\nSEANCE C', texte.replace('SEANCE A', ''), texte.replace('SEANCE B', 'SEANCE A'),
      texte + '\nPoids 30 kg', promptIA(profil, choix, PREFERENCES), 'Hmm...something seems to have gone wrong.'])
      expect(lireReponseIA(x, profil, choix)).toHaveProperty('erreur')
  })
  it('prépare un prompt court avec les 34 exercices du profil maison et lit les trois séances', () => {
    const p: Profil = { ...profil, objectif: 'muscle', niveau: 'moyen', materiel: ['rameur', 'halteres', 'barre', 'traction', 'marche'], jours: 3 }
    const liste = catalogueIA(p, catalogue(), [])
    const prompt = promptIA(p, liste, PREFERENCES)
    expect(liste.size).toBe(34)
    expect(prompt.length).toBeLessThan(1600)
    expect(prompt).not.toMatch(/json|fit-programme|privé/i)
    expect(prompt).toContain('exactement 3 séances')
    const r = lireReponseIA('PROGRAMME Équilibre\nSEANCE A\nsquat-halteres 3 10 90\npompes 3 10 60\nSEANCE B\ntractions 3 6 90\ngainage 2 30 60\nSEANCE C\nrowing-halteres 3 10 90\nrameur-duree 1 300 0', p, liste)
    expect(r).toHaveProperty('programme')
  })
})

describe('coller une réponse', () => {
  it('accepte le JSON brut ou entouré de balises, crée de nouveaux identifiants et respecte les unités', () => {
    const p = nouveau(), a = p.seances[0]
    expect(lireProgramme(p, cat)).toEqual(p)
    expect(p.plan).toEqual([])
    expect(a.exercices.map((l) => [l.exercice, l.series, l.min, l.max, l.repos, l.poids])).toEqual([
      ['pompes', 3, 10, 10, 60, undefined], ['gainage', 2, 30, 30, 0, undefined],
    ])
    const r = lireReponseIA('  ```json\n' + JSON.stringify(modele) + '\n```  ', profil, choix)
    if ('erreur' in r) throw new Error(r.erreur)
    const ids = [p, r.programme].flatMap((x) => [x.id, ...x.seances.flatMap((s) => [s.id, ...s.exercices.map((l) => l.id)])])
    expect(new Set(ids).size).toBe(ids.length)
    expect(commencer(a, cat, [], 'f', 1).nombre).toBe(10)
  })
  it('refuse les réponses incomplètes, trop longues ou étrangères au format', () => {
    for (const brut of ['', '{', '```json\n' + ' '.repeat(60_000), 'x'.repeat(64_001), 'Voici\n' + JSON.stringify(modele)])
      expect(lireReponseIA(brut, profil, choix)).toHaveProperty('erreur')
    for (const x of [null, [], { ...modele, format: 1 }, { ...modele, id: 'actif' }, { ...modele, plan: [] },
      { ...modele, nom: ' ' }, { ...modele, nom: 'A\nB' }, { ...modele, nom: 'a'.repeat(41) },
      { ...modele, seances: [modele.seances[0]] }, { ...modele, seances: [modele.seances[0], { ...modele.seances[1], nom: ' a ' }] },
      { ...modele, seances: [null, null] }]) expect(lire(x)).toHaveProperty('erreur')
  })
  it('rejette chaque ligne invalide sans importer une partie ni renvoyer le texte collé dans la correction', () => {
    for (const exercices of [[], [null], [pompes, pompes], Array(31).fill(pompes),
      ...['inconnu', 'perso-prive', 'squat', 'curl', 'course', '__proto__', 'texte-confidentiel'].map((id) => [{ ...pompes, id }]),
      ...[{ series: 0 }, { series: 11 }, { series: '2' }, { repos: 601 }, { repos: -1 }, { repetitions: 2.5 }, { repetitions: 101 },
        { repetitions: [12] }, { id: 'gainage' }, { poids: 50 }, { kg: 15 }, { secondes: 30 }, { place: 'a' }].map((x) => [{ ...pompes, ...x }]),
      [{ ...gainage, secondes: LIMITES.quantite.s + 1 }]]) {
      const r = lire({ ...modele, seances: [modele.seances[0], { nom: 'B', exercices }] })
      if ('programme' in r) throw new Error(JSON.stringify(exercices))
      expect(r.erreur).toMatch(/^Séance 2/)
      expect(correctionIA(r.erreur)).not.toContain('texte-confidentiel')
    }
  })
})

describe('IA-01 — durée totale d’une séance proposée', () => {
  const reponse = (secondes: number, series = 1, repos = 0) => ({
    ...modele, seances: modele.seances.map((s) => ({ ...s, exercices: [{ ...gainage, secondes, series, repos }] })),
  })
  it('refuse les valeurs extrêmes même si chaque champ et le nombre de jours sont valables', () => {
    expect(lire(reponse(LIMITES.quantite.s, LIMITES.series, LIMITES.repos))).toMatchObject({ erreur: expect.stringContaining('1900 min') })
    expect(lireReponseIA('PROGRAMME A\nSEANCE A\ngainage 10 10800 600\nSEANCE B\ngainage 10 10800 600', profil, choix)).toHaveProperty('erreur')
  })
  it('distingue les écarts à confirmer du refus et recalcule après chaque modification', () => {
    const lu = lire(reponse(60, 10, 60))
    if ('erreur' in lu) throw new Error(lu.erreur)
    const s = lu.programme.seances[0]
    expect(dureeIA(s, 30, cat)).toEqual({ estimee: 30, confirmer: false, refus: false })
    const duree = (secondes: number) => {
      const p = changerLigne(lu.programme, s.id, s.exercices[0].id, { min: secondes, max: secondes })
      return dureeIA(p.seances[0], 30, cat)
    }
    expect(duree(150)).toEqual({ estimee: 45, confirmer: true, refus: false })
    expect(duree(240)).toEqual({ estimee: 60, confirmer: true, refus: false })
    expect(duree(270).refus).toBe(true)
    const courte = lire(reponse(1))
    if ('erreur' in courte) throw new Error(courte.erreur)
    expect(dureeIA(courte.programme.seances[0], 30, cat)).toMatchObject({ confirmer: true, refus: false })
  })
  it('tient compte du tempo choisi dans la validation et l’aperçu', () => {
    const texte = 'PROGRAMME Test\nSEANCE A\npompes 10 50 0\nSEANCE B\npompes 10 50 0'
    expect(lireReponseIA(texte, profil, choix)).toHaveProperty('programme')
    expect(lireReponseIA(texte, profil, choix, { ...PREFERENCES, mode: 'guide', tempo: 7 })).toHaveProperty('erreur')
  })
})

describe('création séparée', () => {
  it('laisse les autres programmes, la séance ouverte et la sélection intacts, même après relecture', () => {
    const actif = nouveau(), autre = nouveau(), projet = nouveau(), s = projet.seances[0]
    const d = { ...VIDE, profil, programme: actif, autres: [autre], encours: commencer(actif.seances[0], cat, [], 'f', 1) }
    const avant = structuredClone(d)
    const modifie = changerLigne(projet, s.id, s.exercices[0].id, { series: 4 })
    const ajout = ajoutIA(d, modifie)!
    expect(Object.keys(ajout)).toEqual(['autres'])
    const apres = appliquer(d, ajout)
    expect(d).toEqual(avant)
    expect(apres.programme).toBe(actif)
    expect(apres.autres).toEqual([autre, modifie])
    expect(apres.encours).toBe(d.encours)
    expect(lireSauvegarde(JSON.stringify(creerSauvegarde(apres)))).toMatchObject({ sauvegarde: { programme: actif, autres: [autre, modifie] } })
    expect(ajoutIA(apres, modifie)).toBeNull()
  })
  it('active uniquement le tout premier et respecte la limite de programmes', () => {
    const p = nouveau()
    expect(ajoutIA(VIDE, p)).toEqual({ programme: p })
    const premier = programmeVide('Premier', profil)
    expect(ajoutIA({ programme: null, autres: [premier] }, p)).toEqual({ autres: [premier, p] })
    expect(ajoutIA({ programme: premier, autres: Array.from({ length: LIMITES.programmes - 1 }, nouveau) }, p)).toBeNull()
  })
})
