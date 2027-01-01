import 'fake-indexeddb/auto'
import { enDate, lundi, numeroJour, plusJours, prevusSemaine } from './semaine'
import { IDBFactory } from 'fake-indexeddb'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { appliquer, attendre, avec, charger, chargesARevoir, CLE_PROPRIETAIRE, ConflitRestauration, ConflitSeance, enregistrer, lireCle, MIGRATIONS, ouvrir, VIDE, type Donnees, toutEffacer } from './base'
import { catalogue, type Perso } from './exercices'
import { lireBut, lireProfil, texteBut, type Profil } from './profil'
import { creerProgramme } from './programme'
import { copiesDisponibles, fichierBrut, lireEcartees, lireSecours, mettreDeCote } from './recuperation'
import { comparer, copieAvantRestauration, restauration } from './restauration'
import { commencer, passerRepos, seriefinie, terminer } from './seance'
import { creerSauvegarde, fichierJson, FORMAT, lireFichier, lireSauvegarde, MAX_OCTETS, nomFichier } from './sauvegarde'
import { TENUE } from './boutique'
import type { MonSport } from './sport'

const profil: Profil = {
  objectif: 'muscle', niveau: 'debutant', lieu: 'maison', materiel: ['halteres', 'banc'], jours: 3, duree: 45,
  personnage: 'femme', cibles: [{ quoi: 'tractions', valeur: 10, depart: 4 }],
}
const perso: Perso[] = [{ id: 'perso-a1', nom: 'Mon exercice', muscle: 'dos', materiel: 'corps', unite: 'rep' }]
const programme = creerProgramme(profil, catalogue(perso))
programme.seances[0].exercices[0].exercice = 'perso-a1'
const ouverte = commencer(programme.seances[0], catalogue(perso), [], 'ouverte', 1000)
const faite = (id: string, debut: number) => terminer(seriefinie(commencer(programme.seances[0], catalogue(perso), [], id, debut), [], debut + 1000), debut + 2000)!
const sport: MonSport = { mode: 'sport', principal: 'basket', rythme: 2, plan: [{ id: 'c1', jour: 4, le: 6000, sport: { quoi: 'basket', genre: 'entrainement', minutes: 90 } }], passees: ['c1|5'] }
const complet: Donnees = { sport, profil, programme, autres: [creerProgramme(profil, catalogue(perso))], pesees: [{ le: 3000, kg: 80 }], perso, encours: ouverte, historique: [faite('a', 1000)], preferences: { mode: 'guide', tempo: 2.5, couleurs: false }, bilan: 5000,
  boutique: { v: 2, achats: [{ id: 'gourde', prix: 40, le: 9000 }], tenue: { ...TENUE, peau: 5, haut: { id: 'logo', c: 'rouge' }, acc: [{ id: 'bonnet', c: 'jaune' }] } }, buts: [{ quoi: 'tractions', valeur: 10, le: 7000 }], photo: { cle: 'x', image: 'data:image/jpeg;base64,AA' }, genes: [{ zone: 'genou', cote: 'g', evite: true, le: 8000 }] }
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})
const ecrireBrut = async (cle: string, valeur: unknown) => {
  const base = await ouvrir()
  await new Promise<void>((ok) => {
    const t = base.transaction('reglages', 'readwrite')
    t.objectStore('reglages').put(valeur, cle)
    t.oncomplete = () => ok()
  })
  base.close()
}

describe('DATA-01 — deux fenêtres sur le même téléphone', () => {
  const une = seriefinie({ ...ouverte, nombre: 12 }, [], 2000)
  const deux = seriefinie({ ...passerRepos(une, 3000), nombre: 10 }, [], 4000)

  it('une fenêtre restée au départ ne remplace pas les deux séries déjà faites', async () => {
    await enregistrer({ encours: ouverte })
    const a = await charger(), b = await charger()
    await enregistrer({ encours: une }, a)
    await enregistrer({ encours: deux }, await charger())
    await expect(enregistrer({ encours: seriefinie(b.encours!, [], 5000) }, b)).rejects.toBeInstanceOf(ConflitSeance)
    const reprise = await charger()
    expect(reprise.encours!.lignes[0].faites.map((s) => s.nombre)).toEqual([12, 10])
    await enregistrer({ encours: null, seances: [terminer(reprise.encours!, 6000)!] }, reprise)
    expect((await charger()).historique[0].exercices[0].series.map((s) => s.nombre)).toEqual([12, 10])
  })

  it('refuse ensemble la clôture dépassée, son historique et ses trophées', async () => {
    await enregistrer({ encours: une })
    const b = await charger()
    await enregistrer({ encours: deux }, await charger())
    await expect(enregistrer({ encours: null, seances: [terminer(une, 5000)!], buts: complet.buts }, b)).rejects.toBeInstanceOf(ConflitSeance)
    expect(await charger()).toEqual({ ...VIDE, encours: deux })
    expect(await avec('readonly', (_r, _s, m) => attendre(m.count()))).toBe(0)
  })

  it('une suppression tardive ne touche pas la nouvelle séance', async () => {
    await enregistrer({ encours: une })
    const b = await charger()
    await enregistrer({ encours: null }, await charger())
    const autre = { ...ouverte, id: 'autre' }
    await enregistrer({ encours: autre }, await charger())
    await expect(enregistrer({ encours: null }, b)).rejects.toBeInstanceOf(ConflitSeance)
    expect((await charger()).encours).toEqual(autre)
  })

  it('ne rouvre pas une séance déjà terminée', async () => {
    await enregistrer({ encours: une })
    const b = await charger(), f = terminer(une, 3000)!
    await enregistrer({ encours: null, seances: [f] }, await charger())
    await expect(enregistrer({ encours: deux }, b)).rejects.toBeInstanceOf(ConflitSeance)
    expect(await charger()).toEqual({ ...VIDE, historique: [f] })
  })

  it('un seul des deux départs concurrents est enregistré', async () => {
    const a = await charger(), b = await charger()
    const premier = enregistrer({ encours: ouverte }, a)
    const second = enregistrer({ encours: { ...ouverte, id: 'autre' } }, b)
    await expect(second).rejects.toBeInstanceOf(ConflitSeance)
    await premier
    expect((await charger()).encours).toEqual(ouverte)
  })

  it('protège aussi une note modifiée sans changer le nombre de séries', async () => {
    await enregistrer({ encours: une })
    const b = await charger()
    const annotee = { ...une, lignes: une.lignes.map((l, i) => i === 0 ? { ...l, note: 'Prise large' } : l) }
    await enregistrer({ encours: annotee }, await charger())
    await expect(enregistrer({ encours: deux }, b)).rejects.toBeInstanceOf(ConflitSeance)
    expect((await charger()).encours).toEqual(annotee)
  })

  it('compare une ancienne charge avec la même normalisation qu’à la reprise', async () => {
    await ecrireBrut('encours', { ...ouverte, poids: 1005, chrono: 1200 })
    const a = await charger()
    expect(a.encours).toMatchObject({ poids: null, chrono: null })
    const suite = seriefinie(a.encours!, [], 2000)
    await enregistrer({ encours: suite }, a)
    expect((await charger()).encours).toEqual(suite)
  })

  it('accepte les gestes successifs du même écran sans attendre la première écriture', async () => {
    await enregistrer({ encours: ouverte })
    const a = await charger()
    await Promise.all([enregistrer({ encours: une }, a), enregistrer({ encours: deux }, appliquer(a, { encours: une }))])
    expect((await charger()).encours).toEqual(deux)
  })

  it('refuse la vue du compte précédent même si la séance est identique', async () => {
    await enregistrer({ encours: une })
    await ecrireBrut(CLE_PROPRIETAIRE, { id: 'a' })
    const ancienne = await charger()
    await ecrireBrut(CLE_PROPRIETAIRE, { id: 'b' })
    await expect(enregistrer({ encours: deux }, ancienne)).rejects.toBeInstanceOf(ConflitSeance)
    expect((await charger()).encours).toEqual(une)
    await enregistrer({ encours: deux }, await charger())
    expect((await charger()).encours).toEqual(deux)
  })
})

describe('profil', () => {
  it('accepte un profil complet et refuse une réponse inconnue ou manquante', () => {
    expect(lireProfil(profil)).toEqual(profil)
    expect(lireProfil({ ...profil, cibles: [] })?.cibles).toEqual([])
    for (const faux of [null, 'x', {}, { ...profil, objectif: 'toString' }, { ...profil, jours: 7 }, { ...profil, materiel: ['fusee'] }, { ...profil, cibles: [{ quoi: 'squat', valeur: -1, depart: 0 }] }]) {
      expect(lireProfil(faux)).toBeNull()
    }
  })
  it('vérifie le but précis', () => {
    expect(lireBut('squat', 82.5)).toEqual({ quoi: 'squat', valeur: 82.5 })
    expect(lireBut('squat', 9999)).toBeNull()
    expect(lireBut('squat', NaN)).toBeNull()
    expect(texteBut({ quoi: 'squat', valeur: 82.5 })).toBe('Squat : 82,5 kg')
  })
})

describe('stockage', () => {
  it('garde tout et le retrouve', async () => {
    expect(await charger()).toEqual(VIDE)
    const { historique, ...reste } = complet
    await enregistrer({ ...reste, seances: historique })
    await enregistrer({ profil: { ...profil, jours: 4 } })
    expect(await charger()).toEqual({ ...complet, profil: { ...profil, jours: 4 } })
  })
  it('retrouve le profil de la version 0.2, sans programme', async () => {
    await ecrireBrut('profil', profil)
    expect(await charger()).toEqual({ ...VIDE, profil })
  })
  it('passe de la version 0.3 à la 0.4 sans rien perdre', async () => {
    const base = await ouvrir(MIGRATIONS.slice(0, 1))
    await new Promise<void>((ok) => {
      const t = base.transaction('reglages', 'readwrite')
      for (const [k, v] of Object.entries({ profil, programme, perso })) t.objectStore('reglages').put(v, k)
      t.oncomplete = () => ok()
    })
    base.close()
    expect(await charger()).toEqual({ ...VIDE, profil, programme, perso })
  })
  it('passe de la version 2.4 à la 2.5 : mêmes séances, séries et volume, avec chaque ancien format', async () => {
    for (let n = 1; n <= FORMAT; n++) {
      globalThis.indexedDB = new IDBFactory()
      const s = lireSauvegarde(readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8'))
      if ('erreur' in s) throw new Error(s.erreur)
      const { historique, profil, programme, autres, perso, pesees, boutique, buts, genes, sport } = s.sauvegarde
      const base = await ouvrir(MIGRATIONS.slice(0, 2))
      await new Promise<void>((ok) => {
        const t = base.transaction(['reglages', 'seances'], 'readwrite')
        for (const [k, v] of Object.entries({ profil, programme, autres, perso, pesees, boutique, buts, genes, sport, compte: { jeton: 'x' } })) t.objectStore('reglages').put(v, k)
        for (const f of historique) t.objectStore('seances').put(f)
        t.oncomplete = () => ok()
      })
      base.close()
      const d = await charger(), total = (l: typeof historique) => l.flatMap((f) => f.exercices.flatMap((e) => e.series)).reduce(([a, b], x) => [a + 1, b + (x.poids ?? 0) * x.nombre], [0, 0])
      const tri = (l: typeof historique) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1))
      expect(d, `format ${n}`).toEqual({ ...VIDE, profil, programme, autres, perso, pesees, boutique, buts, genes, sport, historique: tri(historique) })
      expect(total(d.historique)).toEqual(total(historique))
      expect(await lireCle('compte')).toEqual({ jeton: 'x' })
    }
  })
  it('une séance sautée avant la version 2.29 le reste, et passe dans le programme une seule fois', async () => {
    await enregistrer({ profil, programme, perso })
    const c = programme.plan[0], t = lundi(Date.now())
    await ecrireBrut('sauts', [`${c.id}|${t}`])
    const attendu = { ...programme, exceptions: [{ c: c.id, semaine: enDate(t), saute: true }] }
    expect((await charger()).programme).toEqual(attendu)
    expect(await lireCle('sauts')).toBeUndefined()
    // « Annuler » la remet, et elle ne revient pas sautée
    await enregistrer({ programme })
    expect((await charger()).programme).toEqual(programme)
  })
  it('chaque ancienne semaine continue à l’identique, sans rien écrire de plus', () => {
    for (let n = 1; n < 20; n++) {
      const brut = JSON.parse(readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8')), s = lireSauvegarde(JSON.stringify(brut))
      if ('erreur' in s) throw new Error(s.erreur)
      const p = s.sauvegarde.programme, plan = (brut.programme?.plan ?? []) as { jour: number; le: number }[]
      if (!p) continue
      expect([p.plan, p.dates, p.exceptions], `format ${n}`).toEqual([plan, undefined, undefined])
      const t = plan.reduce((m, c) => Math.max(m, c.le), Date.UTC(2026, 11, 1))
      for (const k of [0, 7, 70]) expect(prevusSemaine(p, plusJours(t, k)).map((x) => numeroJour(x.t)).sort(), `format ${n}`).toEqual(plan.map((c) => c.jour).sort())
    }
  })
  it('ajoute et corrige les séances sans effacer les autres', async () => {
    await enregistrer({ seances: [faite('a', 1000)] })
    await enregistrer({ seances: [faite('b', 5000)], encours: null })
    await enregistrer({ seances: [{ ...faite('a', 1000), ressenti: 'dur' }] })
    const d = await charger()
    expect(d.historique.map((f) => [f.id, f.ressenti])).toEqual([['a', 'dur'], ['b', null]])
    await enregistrer({ supprimer: ['b'] })
    expect((await charger()).historique.map((f) => f.id)).toEqual(['a'])
    expect(appliquer({ ...VIDE, historique: d.historique }, { supprimer: ['a'] }).historique.map((f) => f.id)).toEqual(['b'])
    expect(appliquer({ ...VIDE, historique: [faite('a', 1000)] }, { seances: [faite('b', 5000)] }).historique).toHaveLength(2)
  })
  it('remet tout à zéro, puis repart comme une app neuve', async () => {
    await enregistrer(complet as Parameters<typeof enregistrer>[0])
    await enregistrer({ seances: complet.historique })
    await expect(toutEffacer()).rejects.toBeInstanceOf(ConflitRestauration)
    await enregistrer({ encours: null }, await charger())
    await toutEffacer(await charger())
    expect(await charger()).toEqual(VIDE)
    await enregistrer({ profil })
    expect((await charger()).profil).toEqual(profil)
  })
  it('garde le dernier de plusieurs changements très rapides', async () => {
    await Promise.all([2, 3, 4, 5, 6].map((j) => enregistrer({ profil: { ...profil, jours: j as Profil['jours'] } })))
    expect((await charger()).profil?.jours).toBe(6)
  })
  it('conserve les données quand une version suivante fait évoluer la base', async () => {
    await enregistrer({ programme, seances: complet.historique })
    const base = await ouvrir([...MIGRATIONS, (b) => void b.createObjectStore('essai')])
    expect([...base.objectStoreNames].sort()).toEqual(['essai', 'reglages', 'seances', 'synchro', 'tiroirs'])
    const lu = await new Promise((ok) => {
      const r = base.transaction('reglages').objectStore('reglages').get('programme')
      r.onsuccess = () => ok(r.result)
    })
    base.close()
    expect(lu).toEqual(programme)
  })
  it('signale des données illisibles au lieu de les effacer', async () => {
    await ecrireBrut('programme', { base: '', seances: [{ id: 'a', nom: 'X', exercices: [{ id: 'b', exercice: 'inconnu', series: 3, min: 8, max: 12, repos: 60 }] }] })
    await expect(charger()).rejects.toThrow()
  })
})

describe('restauration et récupération', () => {
  const poids = (kg: number) => {
    const f = faite('x', 1000)
    f.exercices[0].series[0].poids = kg
    return f
  }
  const sauvegarde = (...kg: number[]) => creerSauvegarde({ ...complet, historique: kg.map(poids) })

  it('DATA-02 — distingue ajouts, identiques et conflits puis garde les corrections par défaut', async () => {
    const ancien = sauvegarde(20), identique = faite('y', 2000), neuve = faite('z', 3000)
    ancien.historique.push(identique, neuve)
    await enregistrer({ profil, seances: [poids(45), identique] })
    const d = await charger(), a = comparer(d, ancien)
    expect([a.ajouts.length, a.identiques, a.conflits.length]).toEqual([1, 1, 1])
    const x = restauration(a)
    expect(x.seances).toEqual([neuve])
    await enregistrer(x, d)
    expect((await charger()).historique).toEqual([poids(45), identique, neuve])
    expect(appliquer(d, x)).not.toHaveProperty('restauration')
  })

  it('DATA-02 — un remplacement explicite garde une copie privée récupérable dans les deux sens', async () => {
    await enregistrer({ profil, seances: [poids(45)] })
    const d = await charger()
    await enregistrer(restauration(comparer(d, sauvegarde(20)), new Set(['x'])), d)
    const apres = await charger()
    expect(apres.historique).toEqual([poids(20)])
    const retour = await copieAvantRestauration(apres)
    expect(retour!.historique).toEqual([poids(45)])
    await enregistrer(restauration(comparer(apres, retour!), new Set(['x'])), apres)
    expect((await charger()).historique).toEqual([poids(45)])
    expect((await copieAvantRestauration(await charger()))!.historique).toEqual([poids(20)])
    await ecrireBrut(CLE_PROPRIETAIRE, { id: 'autre' })
    expect(await copieAvantRestauration(apres)).toBeNull()
    expect(await copieAvantRestauration(await charger())).toBeNull()
  })

  it('DATA-02 — un changement après l’aperçu fait échouer tout le lot, même une séance ajoutée depuis', async () => {
    await enregistrer({ profil })
    const d = await charger(), x = restauration(comparer(d, sauvegarde(20)))
    await enregistrer({ seances: [poids(45)] })
    await expect(enregistrer(x, d)).rejects.toBeInstanceOf(ConflitRestauration)
    expect(await charger()).toEqual({ ...d, historique: [poids(45)] })
    expect(await copieAvantRestauration(d)).toBeNull()
    const vue = await charger(), e = restauration(comparer(vue, sauvegarde(20)), new Set(['x']))
    await enregistrer({ seances: [poids(50)] })
    await expect(enregistrer(e, vue)).rejects.toBeInstanceOf(ConflitRestauration)
    expect((await charger()).historique).toEqual([poids(50)])
    await expect(toutEffacer(vue)).rejects.toBeInstanceOf(ConflitRestauration)
  })

  it('DATA-03 — garde 1 000 séances consultables, exportables et la fiche illisible intacte', async () => {
    const saines = Array.from({ length: 1000 }, (_, i) => faite(String(1000 + i), 1000 + i))
    const brute = { id: 'illisible', debut: 'hier', exercices: [null] }
    await enregistrer({ profil })
    await ecrireBrut('connexion', { jeton: 'fictif-confidentiel' })
    await avec('readwrite', (_, s) => Promise.all([...saines, brute].map((x) => attendre(s.put(x)))))
    await expect(charger()).rejects.toThrow()
    const x = await lireSecours()
    expect(x.saines).toEqual(saines)
    expect(x.illisibles).toEqual([brute])
    const texte = await fichierBrut(x.brutes).text()
    expect(texte).not.toContain('fictif-confidentiel')
    expect(JSON.parse(texte).seances).toContainEqual(brute)
    expect(await lireFichier(await fichierJson(x.copie!))).toEqual({ sauvegarde: x.copie })
    expect(await avec('readonly', (_, s) => attendre(s.count()))).toBe(1001)
    await mettreDeCote(x)
    const d = await charger()
    expect(d.historique).toEqual(saines)
    expect((await copiesDisponibles(d)).ecartees).toBe(true)
    expect(await lireEcartees(d)).toEqual([brute])
    expect(await avec('readonly', (_, __, m) => attendre(m.get('seance/illisible')))).toBeUndefined()
    await ecrireBrut(CLE_PROPRIETAIRE, { id: 'nouveau' })
    expect(await lireEcartees(await charger())).toEqual([])
    await expect(lireEcartees(d)).rejects.toThrow()
  })

  it('DATA-03 — une réparation concurrente empêche la mise à l’écart du lot entier', async () => {
    const brutes = [{ id: 'a' }, { id: 'x' }]
    await avec('readwrite', (_, s) => Promise.all(brutes.map((x) => attendre(s.put(x)))))
    const x = await lireSecours()
    await avec('readwrite', (_, s) => attendre(s.put(poids(15))))
    await expect(mettreDeCote(x)).rejects.toThrow()
    expect((await lireSecours()).brutes).toEqual([brutes[0], poids(15)])
    expect(await lireEcartees(VIDE)).toEqual([])
  })

  it('DATA-04 — lit le JSON, le Gzip, refuse les archives tronquées et borne la taille avant lecture', async () => {
    const s = sauvegarde(20), json = await fichierJson(s)
    const gz = await new Response(json.stream().pipeThrough(new CompressionStream('gzip'))).blob()
    for (const f of [json, gz]) expect(await lireFichier(f)).toEqual({ sauvegarde: s })
    expect(await lireFichier(gz.slice(0, gz.size - 6))).toHaveProperty('erreur')
    expect(await lireFichier({ size: MAX_OCTETS + 1 } as Blob)).toHaveProperty('erreur')
  })

  it('DATA-05 — l’encours reste local, bloque la restauration et l’effacement même après ouverture du panneau', async () => {
    const d = await charger(), x = restauration(comparer(d, sauvegarde(20)))
    await enregistrer({ profil, encours: ouverte }, d)
    const active = await charger(), s = creerSauvegarde(active)
    expect(s).not.toHaveProperty('encours')
    expect(() => restauration(comparer(active, s))).toThrow(ConflitRestauration)
    await expect(enregistrer(x, d)).rejects.toBeInstanceOf(ConflitRestauration)
    await expect(toutEffacer(d)).rejects.toBeInstanceOf(ConflitRestauration)
    expect(await charger()).toEqual(active)
  })

  it('DATA-07 — exclut les identifiants en double de l’import, de la vue et de la base', async () => {
    const s = sauvegarde(20, 45), lot = { seances: s.historique }
    expect(lireSauvegarde(JSON.stringify(s))).toMatchObject({ erreur: expect.stringContaining('identifiant') })
    expect(() => appliquer(VIDE, lot)).toThrow('double')
    await expect(enregistrer(lot)).rejects.toThrow('double')
    expect(await charger()).toEqual(VIDE)
    expect(() => appliquer(VIDE, { seances: [poids(45)], supprimer: ['x'] })).toThrow('double')
  })
})

describe('sauvegarde', () => {
  it('se relit à l’identique', () => {
    const s = creerSauvegarde(complet, new Date('2026-12-27T18:00:00Z'))
    expect(lireSauvegarde(JSON.stringify(s))).toEqual({ sauvegarde: s })
    expect(nomFichier(new Date(2026, 0, 5))).toBe('fit-app-v2-sauvegarde-2026-01-05.json')
  })
  it('relit les sauvegardes des versions 0.2 et 0.3 (formats 1 et 2)', () => {
    const r = lireSauvegarde(JSON.stringify({ app: 'fit-app', format: 1, creeLe: '2026-12-27T18:00:00.000Z', profil }))
    expect(r).toMatchObject({ sauvegarde: { profil, programme: null, perso: [], historique: [] } })
    const s2 = lireSauvegarde(JSON.stringify({ app: 'fit-app', format: 2, creeLe: '2026-12-27T18:00:00.000Z', profil, programme, perso }))
    expect(s2).toMatchObject({ sauvegarde: { programme, historique: [] } })
  })
  it('relit le format 3, sans achats ni séries prévues, et garde l’image hors du fichier', () => {
    const { boutique: _, buts: __, ...ancienne } = creerSauvegarde(complet)
    const r = lireSauvegarde(JSON.stringify({ ...ancienne, format: 3 }))
    expect(r).toMatchObject({ sauvegarde: { historique: complet.historique, boutique: { v: 2, achats: [] }, buts: [] } })
    expect(creerSauvegarde(complet)).not.toHaveProperty('photo')
    const f = { ...complet.historique[0], prevu: { series: 12, jours: 3 } }
    expect(lireSauvegarde(JSON.stringify(creerSauvegarde({ ...complet, historique: [f] })))).toMatchObject({ sauvegarde: { historique: [f] } })
  })
  it('refuse les autres fichiers avec un message clair', () => {
    const s = creerSauvegarde(complet)
    const erreur = (x: unknown) => (lireSauvegarde(typeof x === 'string' ? x : JSON.stringify(x)) as { erreur: string }).erreur
    expect(erreur('pas du json')).toMatch(/pas une sauvegarde/)
    expect(erreur({ app: 'autre' })).toMatch(/pas une sauvegarde/)
    expect(erreur('null')).toMatch(/pas une sauvegarde/)
    expect(erreur({ ...s, format: 99 })).toMatch(/plus récente/)
    expect(erreur({ ...s, profil: { ...profil, niveau: 'x' } })).toMatch(/abîmée/)
    expect(erreur({ ...s, historique: [{ ...s.historique[0], debut: 'hier' }] })).toMatch(/abîmée/)
    // un exercice à soi manque : le programme ne serait plus lisible
    expect(erreur({ ...s, perso: [] })).toMatch(/abîmée/)
  })
})

it('isole une ancienne charge hors limite, préserve la valeur brute et permet la correction', async () => {
  const f = faite('a', 1000), autre = faite('b', 9000)
  f.exercices[0].series[0].poids = 1005
  await enregistrer({ seances: [autre], encours: ouverte })
  await expect(enregistrer({ seances: [f], encours: null }, await charger())).rejects.toThrow('Séance illisible')
  expect((await charger()).encours).toEqual(ouverte)
  await avec('readwrite', (_, s) => attendre(s.put(f)))
  const { historique } = await charger()
  expect(historique).toHaveLength(2)
  expect(historique[1]).toEqual(autre)
  expect(historique[0].exercices[0].series[0].poids).toBeNull()
  expect(chargesARevoir(historique[0])).toEqual([{ exercice: 0, serie: 0, kg: 1005 }])
  expect(await avec('readonly', (_, s) => attendre(s.get('a')))).toEqual(f)
  historique[0].exercices[0].series[0].poids = 25
  await enregistrer({ seances: [historique[0]] })
  expect(await lireCle('avant-charge/a')).toEqual(f)
  expect((await charger()).historique).toEqual(historique)
})

it('conserve le signalement des autres séries après correction et réouverture', async () => {
  const f = faite('a', 1000), series = f.exercices[0].series
  series[0].poids = 1005
  series.push({ ...series[0], poids: 1010, le: 2200 })
  await avec('readwrite', (r, s) => Promise.all([attendre(s.put(f)), attendre(r.put({ ...ouverte, poids: 1005, chrono: 50 }, 'encours'))]))
  const d = await charger(), corrigee = structuredClone(d.historique[0])
  expect(d.encours).toMatchObject({ poids: null, chrono: null })
  corrigee.exercices[0].series[0].poids = 26
  const maj = { seances: [corrigee] }, reste = [{ exercice: 0, serie: 1, kg: 1010 }]
  expect(chargesARevoir(appliquer(d, maj).historique[0])).toEqual(reste)
  await enregistrer(maj)
  expect(chargesARevoir((await charger()).historique[0])).toEqual(reste)
  await enregistrer({ supprimer: ['a'] })
  expect(await lireCle('avant-charge/a')).toBeUndefined()
})

it('renouvelle les calculs après correction, suppression ou retour d’une synchronisation', async () => {
  const { gains } = await import('./boutique')
  const { trophees } = await import('./trophees')
  const { derniereFois } = await import('./seance')
  const f = faite('x', 1000), ex = f.exercices[0], id = ex.exercice
  const d = appliquer(VIDE, { seances: [f] }), h = d.historique
  const g = gains(h), t = trophees(h, d.buts)
  expect(gains(h)).toBe(g)
  expect(trophees(h, d.buts)).toBe(t)
  expect(trophees(h, complet.buts)).not.toBe(t)
  expect(derniereFois(id, h)?.series).toEqual(ex.series)
  const modifie = { ...f, exercices: [{ ...ex, series: [{ ...ex.series[0], poids: 75 }] }] }
  const apres = appliquer(d, { seances: [modifie] })
  expect(derniereFois(id, apres.historique)?.series[0].poids).toBe(75)
  expect(derniereFois(id, h)?.series).toEqual(ex.series)
  expect(gains(apres.historique)).not.toBe(g)
  const vide = appliquer(apres, { supprimer: [f.id] })
  expect(derniereFois(id, vide.historique)).toBeNull()
  expect(gains(vide.historique).size).toBe(0)
  await enregistrer({ seances: [modifie] })
  const nouveau = (await charger()).historique
  expect(gains(nouveau)).toEqual(gains(apres.historique))
  expect(gains(nouveau)).not.toBe(gains(apres.historique))
})
