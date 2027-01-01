/** Plusieurs téléphones et le vrai serveur : tout arrive partout, rien ne se perd, personne ne voit les données d'un autre. */
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { readFileSync } from 'node:fs'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { demarrer, ORIGINE, vider } from '../../serveur/local'
import serveur, { empreinte, type Env } from '../../serveur/src/comptes'
import { nouveauCode } from '../compte/codes'
import { catalogue } from '../donnees/exercices'
import { appliquer, attendre, avec, charger, CLE_RETOUR, ecrireCle, enregistrer, lireCle, renommerExercice, toutEffacer, VIDE, type Donnees, type Ecriture } from '../donnees/base'
import { copiesDisponibles, lireEcartees } from '../donnees/recuperation'
import { copieAvantRestauration } from '../donnees/restauration'
import { dupliquer, LIMITES, type Ligne, type Programme } from '../donnees/programme'
import { DATES_MAX, enDate, numeroJour, plusJours } from '../donnees/semaine'
import { FORMAT, lireSauvegarde } from '../donnees/sauvegarde'
import { commencer } from '../donnees/seance'
import { enleverSport, journeeSport, noterSport, poserDate, poserRendezVous, sportDe } from '../donnees/sport'
import { canon } from './fiches'
import * as S from './stock'
import { CHOIX } from '../amis/vitrine'
import { maVitrine } from '../amis/ma-vitrine'

vi.stubEnv('VITE_SERVEUR', 'https://serveur.example')
const C = await import('../compte/client'), M = await import('./moteur')
const amis = await import('../amis/cercle')
const J = 86_400_000
let env: Env, fermer: () => Promise<void>
type Tel = IDBFactory
/** null, tout passe. aller : rien n'arrive. retour : le serveur a fait, la réponse se perd. */
let panne: (n: number) => null | 'aller' | 'retour' = () => null
let demandes = 0, temps = Date.parse('2027-02-01T08:00:00Z')

beforeAll(async () => { ({ env, fermer } = await demarrer(nouveauCode('invitation'))) }, 60_000)
afterAll(() => fermer())
beforeEach(async () => {
  await vider(env)
  vi.spyOn(Date, 'now').mockImplementation(() => temps++)
  panne = () => null
  demandes = 0
  vi.stubGlobal('fetch', async (url: string, x: RequestInit) => {
    const p = panne(demandes++)
    if (p === 'aller') throw new TypeError('coupé')
    const { signal: _, cache: __, credentials: ___, referrerPolicy: ____, ...reste } = x
    const r = await serveur.fetch(new Request(url, { ...reste, headers: { ...(x.headers as object), Origin: ORIGINE, 'CF-Connecting-IP': '192.0.2.1' } }), env)
    if (p === 'retour') throw new TypeError('coupé')
    return r
  })
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

const sauvegarde = (n = 10) => {
  const s = lireSauvegarde(readFileSync(`src/donnees/anciennes/format-${n}.json`, 'utf8'))
  if ('erreur' in s) throw new Error(s.erreur)
  return s.sauvegarde
}
const sur = async <T>(t: Tel, f: () => Promise<T>): Promise<T> => { globalThis.indexedDB = t; return f() }
const ecrire = (t: Tel, x: Ecriture | ((d: Donnees) => Ecriture)) => sur(t, async () => { const d = await charger(); await enregistrer(typeof x === 'function' ? x(d) : x, d) })
const remplir = (t: Tel, n = 10) => {
  const { app: _, format: _f, creeLe: _c, historique, ...donnees } = sauvegarde(n)
  return ecrire(t, { ...donnees, seances: historique })
}
const synchro = (t: Tel) => sur(t, M.synchroniser)
const lire = (t: Tel) => sur(t, charger)
/** Tout ce qui se synchronise, sans ordre. */
const vu = (d: Donnees, corps = false) => {
  const { age: _, taille: __, ...p } = d.profil ?? {} as never
  return canon({
    profil: d.profil && { ...(corps ? d.profil : p), cibles: d.profil.cibles.filter((c) => corps || c.quoi !== 'poids') }, suivi: d.programme?.id ?? null, boutique: d.boutique, buts: d.buts, sport: d.sport, pesees: corps ? d.pesees : null,
    programmes: [...(d.programme ? [d.programme] : []), ...d.autres].sort((a, b) => (a.id < b.id ? -1 : 1)), perso: [...d.perso].sort((a, b) => (a.id < b.id ? -1 : 1)), seances: [...d.historique].sort((a, b) => (a.id < b.id ? -1 : 1)),
  })
}
const volume = (d: Donnees) => [d.historique.length, d.historique.flatMap((f) => f.exercices.flatMap((e) => e.series)).length, d.historique.flatMap((f) => f.exercices.flatMap((e) => e.series)).reduce((n, s) => n + (s.poids ?? 0) * s.nombre, 0)]
/** Une personne : son code sert à tous ses téléphones. */
async function personne(surnom = 'Léa', accord = 2) {
  const invitation = nouveauCode('invitation'), t = new IDBFactory()
  await env.BASE.prepare('INSERT INTO invitations (id, empreinte, surnom, cree_le, expire_le) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), await empreinte('invitation', invitation), surnom, temps, temps + J).run()
  const c = await sur(t, async () => { await C.inscrire(invitation); return (await C.lireConnexion())! })
  if (accord < 2) await env.BASE.prepare('UPDATE comptes SET accord = ? WHERE id = ?').bind(accord, c.compte.id).run()
  return { t, code: c.aNoter!, id: c.compte.id, surnom }
}
const entrer = (t: Tel, code: string) => sur(t, () => C.connecter(code))
const neuf = async (code: string) => { const t = new IDBFactory(); await entrer(t, code); return t }
const surServeur = async (table = 'fiches') => (await env.BASE.prepare(`SELECT * FROM ${table}`).all<Record<string, string>>()).results

describe('SEC-02 — choix du partage sur plusieurs appareils', () => {
  it('un appareil reconnecté garde le choix de masquage et un geste ancien ne le réactive pas', async () => {
    const p = await personne('Sam', 3)
    await remplir(p.t); await synchro(p.t)
    const a = await lire(p.t)
    await amis.actualiser(a)
    const b = await neuf(p.code)
    await synchro(b)
    const d = await lire(b)
    await amis.actualiser(d)
    const reglage = (await C.lireCercle(p.id)).visibilite
    await sur(p.t, () => C.cacherVitrine(p.id))
    await sur(b, async () => {
      await expect(C.reglerVisibilite(p.id, CHOIX, reglage.revision)).rejects.toMatchObject({ raison: 'partage-modifie' })
      await amis.actualiser(appliquer(d, { seances: [{ ...d.historique[0], id: 'locale2' }] }))
      expect((await C.lireCercle(p.id)).visibilite.cache).toBe(true)
      expect(await surServeur('vitrines')).toEqual([])
    })
  })
  it('un masquage hors ligne est indiqué en attente et réessayé au retour du réseau', async () => {
    const p = await personne('Sam', 3)
    await remplir(p.t); await synchro(p.t)
    const d = await lire(p.t)
    await amis.actualiser(d)
    panne = () => 'aller'
    await expect(amis.changerChoix(d, CHOIX, true)).rejects.toMatchObject({ raison: 'reseau' })
    expect(await lireCle('cercle')).toMatchObject({ cache: true, enAttente: true })
    panne = () => null
    await amis.actualiser(d)
    expect(await lireCle('cercle')).toMatchObject({ cache: true, enAttente: false })
    expect(await surServeur('vitrines')).toEqual([])
  })
})

describe('vitrine et propriétaire des séances (SEC-01)', () => {
  it('la publication différée vérifie aussi le propriétaire actuel de la base', async () => {
    const p = await personne('Léa', 3)
    await remplir(p.t); await synchro(p.t)
    const d = await lire(p.t)
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    try {
      amis.bientot(() => d)
      // Une autre fenêtre a rangé ces données entre le geste et la minuterie.
      const c = (await C.lireConnexion())!
      await ecrireCle('compte', { ...c, compte: { ...c.compte, id: 'autre' } })
      await S.donnerA({ id: 'autre', surnom: 'Sam' }, false, false)
      await ecrireCle('compte', c)
      vi.advanceTimersByTime(6000)
    } finally { vi.useRealTimers() }
    // actualiser passe après la minuterie dans la file du cercle.
    await amis.actualiser(d)
    expect(await surServeur('vitrines')).toEqual([])
    await S.donnerA(p, false, false)
    await amis.actualiser(await lire(p.t))
    expect(await surServeur('vitrines')).toHaveLength(1)
  })

  it.each([true, false])('ne publie rien avant le choix, puis seulement les données retenues (réunir : %s)', async (reunir) => {
    const p = await personne('Léa', 3)
    await remplir(p.t); await synchro(p.t)
    const t = new IDBFactory(), f = { ...sauvegarde().historique[0], id: 'locale1' }
    await ecrire(t, { profil: sauvegarde().profil, seances: [f] })
    await entrer(t, p.code)
    const avant = await lire(t)
    const [etat] = await Promise.all([M.synchroniser(), amis.actualiser(avant)])
    expect(etat.quoi).toBe('choix')
    expect(await surServeur('vitrines')).toEqual([])
    await amis.actualiser(avant)
    await amis.changerChoix(avant, { ...CHOIX, jours: false }, false)
    expect(await surServeur('vitrines')).toEqual([])
    await M.choisir(p, reunir)
    // Une ancienne vue ou une minuterie déclenchée avant le choix ne lui appartient pas.
    await amis.actualiser(avant)
    expect(await surServeur('vitrines')).toEqual([])
    const apres = await lire(t)
    expect(apres.historique.some((s) => s.id === f.id)).toBe(reunir)
    await amis.changerChoix(apres, CHOIX, false)
    const lignes = await surServeur('vitrines')
    expect(lignes).toHaveLength(1)
    expect(JSON.parse(lignes[0].contenu)).toEqual(maVitrine(apres))
  })

  it('refuse une vue de Léa après le passage à Sam, même après une écriture optimiste', async () => {
    const lea = await personne('Léa', 3), sam = await personne('Sam', 3)
    await remplir(lea.t); await synchro(lea.t)
    const avant = await lire(lea.t)
    await C.oublier()
    await entrer(lea.t, sam.code)
    expect((await synchro(lea.t)).quoi).toBe('choix')
    await amis.actualiser(avant)
    expect(await surServeur('vitrines')).toEqual([])
    await M.choisir(sam, false)
    await amis.actualiser(appliquer(avant, { bilan: temps }))
    expect(await surServeur('vitrines')).toEqual([])
    const chezSam = await lire(lea.t)
    const d = appliquer(chezSam, { profil: sauvegarde().profil })
    await amis.actualiser(d)
    expect((await surServeur('vitrines')).map((x) => x.compte)).toEqual([sam.id])
    await amis.changerChoix(d, CHOIX, true)
    expect(await surServeur('vitrines')).toEqual([])
  })
})

describe('un nouveau téléphone', () => {
  it('retrouve tout, à l’identique : mêmes séances, séries et volume', async () => {
    const p = await personne()
    await remplir(p.t)
    const avant = await lire(p.t)
    expect((await synchro(p.t)).quoi).toBe('ajour')
    const t2 = await neuf(p.code)
    expect((await synchro(t2)).quoi).toBe('ajour')
    const apres = await lire(t2)
    expect(vu(apres)).toBe(vu(avant))
    expect(volume(apres)).toEqual(volume(avant))
    expect(volume(avant)[0]).toBeGreaterThan(5)
    // et le premier n'a pas bougé
    expect(await lire(p.t)).toEqual(avant)
  })
  it('SYNC-01 — les anciennes sauvegardes partent toutes avec le sport et ses exceptions', async () => {
    for (let n = 1; n <= FORMAT; n++) {
      const p = await personne()
      await remplir(p.t, n)
      if (n === 27) await ecrire(p.t, { sport: sauvegarde(25).sport })
      const avant = await lire(p.t)
      // comme si elles venaient d'une version sans marques
      await sur(p.t, () => avec('readwrite', (_r, _s, m) => attendre(m.clear())))
      expect((await synchro(p.t)).quoi).toBe('ajour')
      const t2 = await neuf(p.code)
      expect((await synchro(t2)).quoi).toBe('ajour')
      expect(vu(await lire(t2)), `format ${n}`).toBe(vu(avant))
      expect(await lire(p.t)).toEqual(avant)
    }
  }, 90_000)
  it('SYNC-01 — un planning local seul impose le choix du propriétaire', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const t = new IDBFactory()
    await ecrire(t, { sport: sauvegarde(25).sport })
    await entrer(t, p.code)
    expect((await synchro(t)).quoi).toBe('choix')
    expect((await lire(t)).sport).toEqual(sauvegarde(25).sport)
  })
  it('SYNC-01 — rattrape une fois un planning déjà rattaché sans marque, même au format courant', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const b = await neuf(p.code); await synchro(b)
    const sport = sauvegarde(25).sport
    await sur(p.t, () => avec('readwrite', (r) => attendre(r.put(sport, 'sport'))))
    panne = () => 'aller'
    expect((await synchro(p.t)).quoi).toBe('attente')
    panne = () => null
    expect((await synchro(p.t)).quoi).toBe('ajour')
    await synchro(b)
    expect((await lire(b)).sport).toEqual(sport)
    demandes = 0
    await synchro(p.t)
    expect(demandes).toBe(1)
  })
  it.each([true, false])('SYNC-01 — le rattrapage respecte le planning du compte, y compris effacé (%s)', async (efface) => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const b = await neuf(p.code); await synchro(b)
    const ancien = sauvegarde(25).sport
    await sur(p.t, () => avec('readwrite', (r) => attendre(r.put(ancien, 'sport'))))
    await ecrire(b, { sport: sauvegarde(14).sport }); await synchro(b)
    if (efface) { await ecrire(b, { sport: VIDE.sport }); await synchro(b) }
    const actuel = (await lire(b)).sport
    const avant = await surServeur()
    expect((await synchro(p.t)).quoi).toBe('ajour')
    expect(await surServeur()).toEqual(avant)
    expect((await lire(p.t)).sport).toEqual(actuel)
    const [copie] = await sur(p.t, () => S.lireTiroirs(p.id))
    expect(copie?.copie).toBe(true)
    expect((await sur(p.t, () => S.lireTiroir(copie.cle, p.id)))?.sport).toEqual(ancien)
    await synchro(p.t)
    expect(await sur(p.t, () => S.lireTiroirs(p.id))).toHaveLength(1)
  })
  it('les gênes ne partent jamais, même avec « Âge, taille et poids », et suivent la personne sur ce téléphone', async () => {
    const lea = await personne('Léa'), sam = await personne('Sam'), t = lea.t
    await remplir(t)
    const genes: Donnees['genes'] = [{ zone: 'genou', cote: 'g', evite: true, le: 5 }, { zone: 'nuque', evite: false, le: 6 }]
    await ecrire(t, { genes })
    await synchro(t)
    await sur(t, () => M.changerCorps(lea.id, true))
    expect(JSON.stringify([await surServeur(), await surServeur('versions'), await surServeur('comptes')])).not.toMatch(/genou|nuque|evite|genes/)
    const t2 = await neuf(lea.code)
    await synchro(t2)
    expect((await lire(t2)).genes).toEqual([])
    // Sam prend le téléphone : il ne les voit pas ; Léa les retrouve
    await sur(t, () => C.oublier())
    await entrer(t, sam.code); await synchro(t)
    await sur(t, () => M.choisir(sam, false))
    expect((await lire(t)).genes).toEqual([])
    await sur(t, () => C.oublier())
    await entrer(t, lea.code); await synchro(t)
    if (M.etatActuel().quoi === 'choix') await sur(t, () => M.choisir(lea, false))
    expect((await lire(t)).genes).toEqual(genes)
  })
  it('la séance en cours, les préférences et la connexion restent sur leur téléphone', async () => {
    const p = await personne()
    await remplir(p.t)
    await ecrire(p.t, { encours: { secret: 'en cours' } as never })
    await synchro(p.t)
    expect(JSON.stringify([await surServeur(), await surServeur('versions')])).not.toMatch(/secret|renouvellement/)
  })
  it('une fois à jour, un passage ne coûte qu’une demande', async () => {
    const p = await personne()
    await remplir(p.t)
    await synchro(p.t)
    demandes = 0
    await synchro(p.t)
    expect(demandes).toBe(1)
    await ecrire(p.t, (d) => ({ profil: { ...d.profil!, jours: 2 } }))
    demandes = 0
    await synchro(p.t)
    expect(demandes).toBe(2)
  })
})

describe('l’âge, la taille et le poids', () => {
  const corps = (d: Donnees): Ecriture => ({ profil: { ...d.profil!, taille: 178, cibles: [{ quoi: 'poids', valeur: 75, depart: 78.25 }] }, pesees: [{ le: temps - 9 * J, kg: 78.25 }, { le: temps - J, kg: 77.25 }] })
  it('ne partent qu’après un oui, et un non les enlève du serveur sans rien enlever des téléphones', async () => {
    const p = await personne()
    await remplir(p.t)
    await ecrire(p.t, corps)
    const t2 = await neuf(p.code)
    await synchro(p.t); await synchro(t2)
    expect((await surServeur()).filter((x) => /corps|pesee/.test(x.cle))).toEqual([])
    expect(JSON.stringify(await surServeur())).not.toMatch(/taille|7[78]\.25/)
    expect((await lire(t2)).pesees).toEqual([])
    await sur(p.t, () => M.changerCorps(p.id, true))
    await synchro(t2)
    expect(vu(await lire(t2), true)).toBe(vu(await lire(p.t), true))
    // l'autre téléphone a appris le oui, et envoie aussi
    await ecrire(t2, (d) => ({ pesees: [...d.pesees, { le: temps, kg: 76 }] }))
    await synchro(t2); await synchro(p.t)
    expect((await lire(p.t)).pesees).toHaveLength(3)
    await sur(t2, () => M.changerCorps(p.id, false))
    await synchro(p.t)
    expect((await surServeur()).filter((x) => /corps|pesee/.test(x.cle))).toEqual([])
    for (const t of [p.t, t2]) expect([(await lire(t)).pesees.length, (await lire(t)).profil!.taille]).toEqual([3, 178])
    // de nouveau oui : tout repart
    await sur(p.t, () => M.changerCorps(p.id, true))
    const t3 = await neuf(p.code)
    await synchro(t3)
    expect(vu(await lire(t3), true)).toBe(vu(await lire(p.t), true))
  })
})

describe('la première connexion', () => {
  it('compte vide : les données du téléphone deviennent les siennes, sans question', async () => {
    const p = await personne(), t = new IDBFactory()
    await remplir(t)
    const avant = await lire(t)
    await entrer(t, p.code)
    expect((await synchro(t)).quoi).toBe('ajour')
    expect(await lire(t)).toEqual(avant)
    expect((await surServeur()).filter((x) => x.cle.startsWith('seance/'))).toHaveLength(avant.historique.length)
  })
  it('compte déjà rempli : rien ne bouge avant la réponse', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const t = new IDBFactory(), f = { ...sauvegarde().historique[0], id: 'autre1' }
    await ecrire(t, { profil: sauvegarde().profil, seances: [f] })
    await entrer(t, p.code)
    const avant = [await lire(t), await surServeur()]
    const e = await synchro(t)
    expect(e).toMatchObject({ quoi: 'choix', ici: { qui: null, seances: 1 } })
    // continuer à s'entraîner ne change rien
    await ecrire(t, { seances: [{ ...f, id: 'autre2' }] })
    expect((await synchro(t)).quoi).toBe('choix')
    expect(await surServeur()).toEqual(avant[1])
    expect((await lire(t)).historique).toHaveLength(2)
  })
  it('réunir : tout est là, sans doublon, et l’état d’avant reste 30 jours', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    // le même fichier restauré sur l'autre téléphone, plus une séance et un programme à lui
    const t = new IDBFactory(), s = sauvegarde(), q = dupliquer(s.programme!, 'À lui', temps)
    await remplir(t)
    await ecrire(t, (d) => ({ seances: [{ ...s.historique[0], id: 'autre1' }], autres: [...d.autres, q] }))
    await entrer(t, p.code)
    await synchro(t)
    await sur(t, () => M.choisir(p, true))
    await synchro(p.t)
    const a = await lire(p.t)
    expect(vu(await lire(t))).toBe(vu(a))
    expect(a.historique).toHaveLength(s.historique.length + 1)
    expect(a.autres.map((x) => x.nom)).toContain('À lui')
    expect(a.autres).toHaveLength(s.autres.length + 1)
    expect(await sur(t, () => S.lireTiroirs(p.id))).toMatchObject([{ copie: true, seances: s.historique.length + 1 }])
    temps += 31 * J
    await sur(t, () => S.nettoyerTiroirs())
    expect(await sur(t, () => S.lireTiroirs(p.id))).toEqual([])
  })
  it('ranger à part : le compte arrive seul, et ce qui était là reste récupérable, sans date limite', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const t = new IDBFactory()
    await ecrire(t, { profil: sauvegarde().profil, seances: [{ ...sauvegarde().historique[0], id: 'autre1' }] })
    await entrer(t, p.code)
    await synchro(t)
    await sur(t, () => M.choisir(p, false))
    expect(vu(await lire(t))).toBe(vu(await lire(p.t)))
    expect(JSON.stringify(await surServeur())).not.toContain('autre1')
    temps += 400 * J
    await sur(t, () => S.nettoyerTiroirs())
    const [x] = await sur(t, () => S.lireTiroirs(p.id))
    expect(x).toMatchObject({ copie: false, nom: null, seances: 1 })
    expect((await sur(t, () => S.lireTiroir(x.cle, p.id)))!.historique[0].id).toBe('autre1')
  })
})

describe('deux personnes sur le même téléphone', () => {
  it('SEC-04 — une archive se récupère hors ligne par son propriétaire, jamais par le compte suivant', async () => {
    const lea = await personne('Léa'), sam = await personne('Sam')
    await remplir(lea.t); await synchro(lea.t)
    const t = new IDBFactory()
    await remplir(t)
    await entrer(t, lea.code); await synchro(t)
    await sur(t, () => M.choisir(lea, false))
    panne = () => 'aller'
    const [archive] = await S.lireTiroirs(lea.id)
    expect((await S.lireTiroir(archive.cle, lea.id))?.historique).toHaveLength(sauvegarde().historique.length)
    await C.oublier()
    expect(await S.lireTiroirs(null)).toEqual([])
    expect(await S.lireTiroir(archive.cle, lea.id)).toBeNull()
    await expect(S.effacerTiroir(archive.cle, null)).rejects.toThrow(S.AutrePersonne)
    panne = () => null
    await entrer(t, sam.code)
    expect(await S.lireTiroirs(lea.id)).toEqual([])
    await synchro(t); await M.choisir(sam, false)
    expect(await S.lireTiroirs(sam.id)).toEqual([])
    expect(await S.lireTiroir(archive.cle, sam.id)).toBeNull()
    await expect(S.effacerTiroir(archive.cle, sam.id)).rejects.toThrow(S.AutrePersonne)
    await expect(S.donnerA(lea, false, false)).rejects.toThrow(S.AutrePersonne)
    await entrer(t, lea.code); await synchro(t)
    if (M.etatActuel().quoi === 'choix') await M.choisir(lea, false)
    expect(await S.lireTiroirs(lea.id)).toEqual([archive])
    await S.effacerTiroir(archive.cle, lea.id)
    expect(await S.lireTiroirs(lea.id)).toEqual([])
  })
  it('SEC-04 — une archive locale ancienne sans propriétaire reste récupérable hors compte', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const cle = 'avant-1'
    await avec('readwrite', (_r, _s, _m, tiroirs) => attendre(tiroirs.put({ cle, le: 1, qui: null, reglages: { profil: sauvegarde().profil }, seances: [], marques: [] })))
    expect(await S.lireTiroirs(p.id)).toEqual([])
    await C.oublier()
    expect(await S.lireTiroirs(null)).toMatchObject([{ cle, nom: null }])
    expect((await S.lireTiroir(cle, null))?.profil).toEqual(sauvegarde().profil)
  })
  it('SEC-04 — les copies de retour et séances mises de côté suivent le propriétaire, y compris hors ligne', async () => {
    const p = await personne(), t = p.t
    await remplir(t)
    await ecrireCle(CLE_RETOUR, { le: temps, copie: sauvegarde() })
    await ecrireCle('seances-ecartees//1', { seance: { id: 'locale' } })
    await synchro(t)
    const vue = await lire(t)
    const verifier = async (d: Donnees, accessible: boolean) => {
      expect(await copiesDisponibles(d)).toEqual({ retour: accessible, ecartees: accessible })
      expect((await copieAvantRestauration(d))?.profil).toEqual(accessible ? sauvegarde().profil : undefined)
      expect(await lireEcartees(d)).toEqual(accessible ? [{ id: 'locale' }] : [])
    }
    panne = () => 'aller'
    await verifier(vue, true)
    await C.oublier()
    await verifier(vue, false)
    await toutEffacer(vue)
    expect(await S.lireTiroirs(null)).toEqual([])
    panne = () => null
    await entrer(t, p.code); await synchro(t)
    await verifier(await lire(t), true)
    await M.supprimerCompte(p.id)
    await verifier(await lire(t), true)
  })
  it('SEC-04 — « Tout effacer » ne touche pas au tiroir d’un autre compte', async () => {
    const lea = await personne('Léa'), sam = await personne('Sam'), t = lea.t
    await remplir(t); await synchro(t)
    await ecrire(t, { seances: [{ ...sauvegarde().historique[0], id: 'iciuniquement' }] })
    await entrer(t, sam.code); await synchro(t); await M.choisir(sam, false)
    await C.oublier(() => toutEffacer())
    expect(await S.lireTiroirs(null)).toEqual([])
    await entrer(t, lea.code); await synchro(t)
    expect((await lire(t)).historique.map((x) => x.id)).toContain('iciuniquement')
  })
  it('chacune retrouve ses données, même ce qui n’était pas encore envoyé, et rien ne se mélange', async () => {
    const lea = await personne('Léa'), sam = await personne('Sam'), t = lea.t
    await remplir(t); await synchro(t)
    await ecrire(sam.t, { profil: sauvegarde().profil, seances: [{ ...sauvegarde().historique[0], id: 'sam1' }] }); await synchro(sam.t)
    // Léa note une séance sans réseau, puis Sam prend le téléphone
    panne = () => 'aller'
    await ecrire(t, { seances: [{ ...sauvegarde().historique[0], id: 'lea9' }] })
    await synchro(t)
    await sur(t, () => C.oublier())
    panne = () => null
    const deLea = vu(await lire(t))
    await entrer(t, sam.code)
    expect(await synchro(t)).toMatchObject({ quoi: 'choix', ici: { qui: { surnom: 'Léa' } } })
    await sur(t, () => M.choisir(sam, false))
    expect((await lire(t)).historique.map((x) => x.id)).toEqual(['sam1'])
    expect(await sur(t, () => S.lireTiroirs(sam.id))).toEqual([])
    expect(await sur(t, () => S.lireTiroir(lea.id, sam.id))).toBeNull()
    await ecrire(t, { seances: [{ ...sauvegarde().historique[0], id: 'sam2' }] })
    await synchro(t)
    // Léa revient
    await sur(t, () => C.oublier())
    await entrer(t, lea.code)
    await synchro(t)
    await sur(t, () => M.choisir(lea, false))
    expect(vu(await lire(t))).toBe(deLea)
    const par = async (id: string) => (await surServeur()).filter((x) => x.compte === id && x.cle.startsWith('seance/')).map((x) => x.cle)
    expect(await par(lea.id)).toContain('seance/lea9')
    expect((await par(lea.id)).filter((x) => x.includes('sam'))).toEqual([])
    expect((await par(sam.id)).sort()).toEqual(['seance/sam1', 'seance/sam2'])
  })
  it('un nouveau surnom suit les données rangées, et ne touche pas celles d’une autre', async () => {
    const lea = await personne('Léa'), sam = await personne('Sam'), t = lea.t
    await remplir(t); await synchro(t)
    await sur(t, () => M.changerSurnom(lea.id, 'Lélé'))
    expect(await sur(t, C.lireConnexion)).toMatchObject({ compte: { id: lea.id, surnom: 'Lélé' } })
    expect(await sur(t, () => lireCle('proprietaire'))).toEqual({ id: lea.id, surnom: 'Lélé' })
    // Sam se connecte ici : les données restent au nom de Léa, même s'il change le sien
    await entrer(t, sam.code)
    await synchro(t)
    await sur(t, () => M.changerSurnom(sam.id, 'Samy'))
    expect(await sur(t, () => lireCle('proprietaire'))).toEqual({ id: lea.id, surnom: 'Lélé' })
    await sur(t, () => M.choisir({ id: sam.id, surnom: 'Samy' }, false))
    expect(await sur(t, () => S.lireTiroirs(sam.id))).toEqual([])
    expect((await sur(t, () => S.situation(lea.id))).tiroir).toBe(true)
    // sans réseau, rien ne change
    panne = () => 'aller'
    expect(await sur(t, () => M.changerSurnom(sam.id, 'Autre').then(() => 'ok', C.raison))).toBe('reseau')
    expect((await sur(t, C.lireConnexion))!.compte.surnom).toBe('Samy')
  })
  it('un compte refait : la personne réunit ses données, et tout repart vers le nouveau', async () => {
    const p = await personne('Léa')
    await remplir(p.t); await synchro(p.t)
    const avant = vu(await lire(p.t))
    await env.BASE.prepare('DELETE FROM appareils').run()
    await env.BASE.prepare('DELETE FROM comptes').run()
    expect((await synchro(p.t)).quoi).toBe('eteint')
    const q = await personne('Léa')
    await entrer(p.t, q.code)
    expect((await synchro(p.t)).quoi).toBe('choix')
    await sur(p.t, () => M.choisir(q, true))
    const t2 = await neuf(q.code)
    await synchro(t2)
    expect(vu(await lire(t2))).toBe(avant)
  })
  it('SEC-03 — après 61 jours hors connexion, la suppression non confirmée ne détache pas le profil', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const avant = await lire(p.t)
    temps += 61 * J
    demandes = 0
    await expect(sur(p.t, () => M.supprimerCompte(p.id))).rejects.toMatchObject({ raison: 'deconnecte' })
    expect(demandes).toBe(1)
    expect((await surServeur('comptes')).map((x) => x.id)).toEqual([p.id])
    expect(await sur(p.t, () => S.estProprietaire(p.id))).toBe(true)
    expect(await lire(p.t)).toEqual(avant)
  })
  it('supprimer son compte garde tout ici, et un nouveau compte repart de zéro', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const avant = await lire(p.t)
    await sur(p.t, () => M.supprimerCompte(p.id))
    expect([await lire(p.t), await surServeur()]).toEqual([avant, []])
    const q = await personne()
    await entrer(p.t, q.code)
    expect((await synchro(p.t)).quoi).toBe('ajour')
    expect((await surServeur()).filter((x) => x.cle.startsWith('seance/'))).toHaveLength(avant.historique.length)
  })
  it('DATA-01 — peut commencer sans compte juste après sa suppression, sans rouvrir l’app', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    let vue = await lire(p.t)
    vi.stubGlobal('document', new EventTarget())
    vi.stubGlobal('addEventListener', vi.fn())
    vi.stubGlobal('removeEventListener', vi.fn())
    const arreter = M.demarrer(async () => { vue = await charger() })
    try {
      await M.maintenant()
      await M.supprimerCompte(p.id)
      const encours = commencer(vue.programme!.seances[0], catalogue(vue.perso), vue.historique, 'locale', Date.now())
      await enregistrer({ encours }, vue)
      expect((await charger()).encours).toEqual(encours)
    } finally { arreter() }
  })
  it('chaque lecture et chaque écriture vérifie à qui sont les données', async () => {
    const lea = await personne('Léa'), sam = await personne('Sam'), t = lea.t
    await remplir(t); await synchro(t)
    const avant = await lire(t), f = { ...avant.historique[0], id: 'intrus' }
    const recue = { cle: 'seance/intrus', rev: 9, le: 1, format: FORMAT, contenu: JSON.stringify(f) }
    for (const faire of [() => S.aEnvoyer(sam.id, true, FORMAT), () => S.recevoir(sam.id, [recue], 9, FORMAT), () => S.accuser(sam.id, { fiches: [] }, { de: 0, a: 1, acceptees: [], conflits: [recue], versions: [] }, FORMAT), () => S.remettre(sam.id, recue, FORMAT), () => S.oublierCorps(sam.id), () => S.debloquer(sam.id, 1), () => S.depuis(sam.id)] as (() => Promise<unknown>)[]) {
      await expect(sur(t, faire)).rejects.toThrow(S.AutrePersonne)
    }
    expect(await lire(t)).toEqual(avant)
    demandes = 0
    for (const faire of [() => C.lirePage(sam.id, 0), () => C.envoyerLot(sam.id, [], []), () => C.lireAnciennes(sam.id), () => C.changerCorps(sam.id, true), () => C.accepter(sam.id)] as (() => Promise<unknown>)[]) expect(await sur(t, () => faire().then(() => 'ok', C.raison))).toBe('autre-compte')
    expect(demandes).toBe(0)
  })
  it('quelqu’un d’autre se connecte pendant un envoi : rien ne part sous son nom', async () => {
    const lea = await personne('Léa'), sam = await personne('Sam')
    await remplir(lea.t)
    await synchro(lea.t)
    await ecrire(lea.t, { seances: [{ ...sauvegarde().historique[0], id: 'lea9' }] })
    // le changement de compte arrive juste après la première demande
    let fait = false
    const vrai = globalThis.fetch
    vi.stubGlobal('fetch', async (u: string, x: RequestInit) => {
      const r = await vrai(u, x)
      if (!fait) { fait = true; await C.connecter(sam.code) }
      return r
    })
    expect((await synchro(lea.t)).quoi).not.toBe('ajour')
    vi.stubGlobal('fetch', vrai)
    expect((await surServeur()).filter((x) => x.compte === sam.id)).toEqual([])
  })
})

describe('DATA-06 — toutes les archives du compte', () => {
  it.each([101, 1000])('exporte %i versions sans trou ni doublon, même si les dates coïncident', async (n) => {
    const p = await personne(), autre = await personne('Sam')
    const lignes = Array.from({ length: n }, (_, i) => ({
      id: i % 2 ? crypto.randomUUID() : crypto.randomUUID().replaceAll('-', ''),
      gardeLe: n === 101 ? temps : temps - (i % 3),
    }))
    const inserer = (id: string, donnees: typeof lignes) => env.BASE.prepare(`INSERT INTO versions (id, compte, cle, le, format, contenu, raison, garde_le)
      SELECT json_extract(value, '$.id'), ?1, 'seance/exemple', ?2, ?3, ?4, 'remplacee', json_extract(value, '$.gardeLe') FROM json_each(?5)`)
      .bind(id, temps, FORMAT, JSON.stringify(sauvegarde().historique[0]), JSON.stringify(donnees)).run()
    await inserer(p.id, [...lignes, { id: crypto.randomUUID(), gardeLe: temps - 31 * J }])
    await inserer(autre.id, [{ id: crypto.randomUUID(), gardeLe: temps }])
    const attendues = lignes.sort((a, b) => b.gardeLe - a.gardeLe || (a.id < b.id ? -1 : 1)).map((x) => x.id)
    const { anciennes } = await sur(p.t, () => M.toutLire(p.id))
    expect(anciennes.map((x) => x.id)).toEqual(attendues)
    // La perte de la deuxième page ne doit jamais produire un export partiel.
    demandes = 0
    panne = (i) => i === 2 ? 'aller' : null
    await expect(sur(p.t, () => M.toutLire(p.id))).rejects.toMatchObject({ raison: 'reseau' })
  }, 20_000)
})

describe('la même chose changée sur deux téléphones', () => {
  const deux = async () => { const p = await personne(); await remplir(p.t); await synchro(p.t); const b = await neuf(p.code); await synchro(b); return { p, a: p.t, b } }
  const partout = async (...l: Tel[]) => { for (let i = 0; i < 2; i++) for (const t of l) await synchro(t); const v = await Promise.all([lire(l[0])]); for (const t of l.slice(1)) expect(vu(await lire(t))).toBe(vu(v[0])); return v[0] }
  it('séance : la plus récente reste partout, l’autre se remet', async () => {
    const { p, a, b } = await deux(), f = (await lire(a)).historique[0]
    await ecrire(a, { seances: [{ ...f, nom: 'De A' }] })
    await ecrire(b, { seances: [{ ...f, nom: 'De B' }] })
    // A arrive en premier au serveur, puis B gagne ; ensuite l'inverse
    const nom = (d: Donnees) => d.historique.find((x) => x.id === f.id)!.nom
    expect(nom(await partout(a, b))).toBe('De B')
    const v = await sur(a, () => C.lireAnciennes(p.id))
    expect(v.map((x) => [x.cle, JSON.parse(x.contenu).nom])).toEqual([[`seance/${f.id}`, 'De A']])
    expect(await sur(a, () => S.remettre(p.id, v[0], FORMAT))).toBe(true)
    expect(nom(await partout(a, b))).toBe('De A')
    expect((await sur(a, () => C.lireAnciennes(p.id))).map((x) => JSON.parse(x.contenu).nom).sort()).toEqual(['De A', 'De B'])
  })
  it('séance : celui qui envoie en second mais a changé plus tôt perd, et sa version est gardée', async () => {
    const { p, a, b } = await deux(), f = (await lire(a)).historique[0]
    await ecrire(b, { seances: [{ ...f, nom: 'De B' }] })
    await ecrire(a, { seances: [{ ...f, nom: 'De A' }] })
    const d = await partout(a, b)
    expect(d.historique.find((x) => x.id === f.id)!.nom).toBe('De A')
    expect((await sur(b, () => C.lireAnciennes(p.id))).map((x) => JSON.parse(x.contenu).nom)).toEqual(['De B'])
  })
  it('programme : les deux restent', async () => {
    const { a, b } = await deux(), n = (await lire(a)).autres.length
    await ecrire(a, (d) => ({ programme: { ...d.programme!, nom: 'De A' } }))
    await ecrire(b, (d) => ({ programme: { ...d.programme!, nom: 'De B' } }))
    const d = await partout(a, b)
    expect(d.programme!.nom).toBe('De A')
    expect(d.autres).toHaveLength(n + 1)
    expect(d.autres.map((x) => x.nom)).toContain('De B (autre version)')
  })
  it('supprimée d’un côté : partie partout, récupérable ; mais changée ailleurs entre-temps, elle reste', async () => {
    const { p, a, b } = await deux(), [f, g] = (await lire(a)).historique
    await ecrire(a, { supprimer: [f.id] })
    let d = await partout(a, b)
    expect(d.historique.map((x) => x.id)).not.toContain(f.id)
    expect((await sur(b, () => C.lireAnciennes(p.id)))).toMatchObject([{ cle: `seance/${f.id}`, raison: 'supprimee' }])
    await ecrire(b, { seances: [{ ...g, nom: 'Corrigée' }] })
    await ecrire(a, { supprimer: [g.id] })
    d = await partout(b, a)
    expect(d.historique.find((x) => x.id === g.id)!.nom).toBe('Corrigée')
  })
  it('le planning passe tel quel : dates, jours déplacés, sautés ou enlevés, supersets, « 2 × » et drop sets', async () => {
    const p = await personne(), voulu = sauvegarde(22).programme!, lignes = voulu.seances.flatMap((s) => s.exercices)
    expect([voulu.dates?.length, voulu.exceptions?.length, lignes.some((l) => l.groupe), lignes.some((l) => l.deux), lignes.some((l) => l.drop), lignes.some((l) => l.entre)]).toEqual([3, 4, true, true, true, true])
    expect(sauvegarde(22).historique.some((f) => f.exercices.some((e) => e.series.some((s) => s.baisses)))).toBe(true)
    await remplir(p.t, 22)
    await synchro(p.t)
    const b = await neuf(p.code)
    await synchro(b)
    expect((await lire(b)).programme).toEqual(voulu)
    expect(vu(await lire(b))).toBe(vu(await lire(p.t)))
    // un jour sauté ici se voit là-bas
    const saute = (await lire(b)).programme!
    await ecrire(b, { programme: { ...saute, exceptions: saute.exceptions!.slice(1) } })
    await partout(b, p.t)
    expect((await lire(p.t)).programme!.exceptions).toEqual(voulu.exceptions!.slice(1))
  })
  it('le plus gros programme possible passe aussi, avec toutes ses options et ses dates', async () => {
    const p = await personne(), s = sauvegarde(21).programme!
    const ligne = (k: string): Ligne => ({ id: k, exercice: 'elevations-machine', series: 10, min: 100, max: 100, repos: 600, poids: { kg: 102.5, le: temps }, ecarts: Array(10).fill(12.5), echauffement: 3, saut: 2.5, cote: 'jambe', deux: true, drop: { baisses: 2, chaque: true } })
    const seances = Array.from({ length: LIMITES.seances }, (_, i) => ({ id: `mc8zz0a1b2c3s${i}`, nom: 'x'.repeat(40), exercices: Array.from({ length: LIMITES.exercices }, (_, k) => ligne(`mc8zz0a1b2l${i}k${k}`)) }))
    const gros: Programme = {
      ...s, nom: 'x'.repeat(40), seances, exceptions: undefined, plan: seances.flatMap((x, i) => Array.from({ length: 7 }, (_, jour) => ({ id: `mc8zz0a1b2p${i}j${jour}`, jour, le: temps, seance: x.id }))),
      dates: Array.from({ length: DATES_MAX }, (_, k) => ({ id: `mc8zz0a1b2d${k}`, date: enDate(plusJours(temps, k)), le: temps, seance: seances[0].id })),
    }
    delete gros.exceptions
    expect(JSON.stringify(gros).length).toBeGreaterThan(130_000)
    await remplir(p.t, 21)
    await ecrire(p.t, { programme: gros })
    await synchro(p.t)
    const b = await neuf(p.code)
    await synchro(b)
    expect((await lire(b)).programme).toEqual(gros)
  })
  it('achats et trophées se réunissent', async () => {
    const { a, b } = await deux()
    await ecrire(a, (d) => ({ boutique: { ...d.boutique, achats: [...d.boutique.achats, { id: 'plante', prix: 1, le: temps }] } }))
    await ecrire(b, (d) => ({ boutique: { ...d.boutique, achats: [...d.boutique.achats, { id: 'enceinte', prix: 1, le: temps }] } }))
    expect((await partout(a, b)).boutique.achats.map((x) => x.id)).toEqual(expect.arrayContaining(['plante', 'enceinte']))
  })
  it('un écran pas encore à jour n’efface pas ce qui vient d’arriver', async () => {
    const { a, b } = await deux(), ecran = await lire(a), q = dupliquer(ecran.programme!, 'Arrivé', temps)
    await ecrire(b, (d) => ({ autres: [...d.autres, q] }))
    await synchro(b); await synchro(a)
    // l'écran de A montre encore l'état d'avant
    const x: Ecriture = { autres: ecran.autres.slice(1), programme: { ...ecran.programme!, nom: 'Renommé' } }
    await sur(a, () => enregistrer(x, ecran))
    expect(appliquer(ecran, x).autres.map((y) => y.id)).not.toContain(q.id)
    const d = await partout(a, b)
    expect(d.autres.map((y) => y.nom)).toContain('Arrivé')
    expect(d.programme!.nom).toBe('Renommé')
    expect(d.autres).toHaveLength(ecran.autres.length)
  })
})

describe('le réseau coupe', () => {
  it('à n’importe quelle demande, à l’aller ou au retour : rien ne se perd ni ne se double', async () => {
    for (const sens of ['aller', 'retour'] as const) {
      for (let k = 0; k < 7; k++) {
        const p = await personne(), b = await neuf(p.code)
        await remplir(p.t); await synchro(p.t); await synchro(b)
        const [f, g] = (await lire(b)).historique
        await ecrire(p.t, (d) => ({ seances: [{ ...f, nom: 'De A' }, { ...f, id: 'neuve' }], programme: { ...d.programme!, nom: 'De A' } }))
        await ecrire(b, (d) => ({ seances: [{ ...f, nom: 'De B' }], supprimer: [g.id], programme: { ...d.programme!, nom: 'De B' } }))
        await synchro(p.t)
        demandes = 0
        panne = (n) => (n === k ? sens : null)
        await synchro(b)
        panne = () => null
        for (let i = 0; i < 3; i++) { expect((await synchro(b)).quoi).toBe('ajour'); expect((await synchro(p.t)).quoi).toBe('ajour') }
        const [x, y] = [await lire(p.t), await lire(b)], ou = `${sens} ${k}`
        expect(vu(x), ou).toBe(vu(y))
        expect(x.historique.find((z) => z.id === f.id)!.nom, ou).toBe('De B')
        expect(x.historique.filter((z) => z.id === 'neuve' || z.id === g.id).map((z) => z.id), ou).toEqual(['neuve'])
        expect(x.autres.filter((z) => z.nom.endsWith('(autre version)')), ou).toHaveLength(1)
        const v = (await surServeur('versions')).filter((z) => z.compte === p.id).map((z) => JSON.parse(z.contenu).nom).sort()
        expect(v, ou).toEqual(['De A', g.nom].sort())
        await vider(env)
      }
    }
  }, 60_000)
  it('une séance changée pendant son propre envoi repart', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const f = (await lire(p.t)).historique[0]
    await ecrire(p.t, { seances: [{ ...f, nom: 'Un' }] })
    const vrai = globalThis.fetch
    let fait = false
    vi.stubGlobal('fetch', async (u: string, x: RequestInit) => {
      const r = await vrai(u, x)
      if (x.method === 'POST' && !fait) { fait = true; await enregistrer({ seances: [{ ...f, nom: 'Deux' }] }) }
      return r
    })
    await synchro(p.t)
    expect((await surServeur()).find((x) => x.cle === `seance/${f.id}`)!.contenu).toContain('"Deux"')
    expect((await lire(p.t)).historique.find((x) => x.id === f.id)!.nom).toBe('Deux')
  })
  it('une séance arrivée d’ailleurs entre la lecture et l’envoi n’est pas sautée', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const f = (await lire(p.t)).historique[0]
    await ecrire(p.t, { seances: [{ ...f, id: 'dici' }] })
    const vrai = globalThis.fetch
    let fait = false
    vi.stubGlobal('fetch', async (u: string, x: RequestInit) => {
      const r = await vrai(u, x)
      if (x.method === 'GET' && !fait) {
        fait = true
        await env.BASE.prepare('UPDATE comptes SET rev = rev + 1').run()
        await env.BASE.prepare('INSERT INTO fiches (compte, cle, rev, le, format, contenu) VALUES (?1, ?2, (SELECT rev FROM comptes), ?3, ?4, ?5)').bind(p.id, 'seance/dailleurs', temps, FORMAT, JSON.stringify({ ...f, id: 'dailleurs' })).run()
      }
      return r
    })
    await synchro(p.t)
    vi.stubGlobal('fetch', vrai)
    await synchro(p.t)
    expect((await lire(p.t)).historique.map((x) => x.id)).toEqual(expect.arrayContaining(['dici', 'dailleurs']))
  })
  it('sans réseau, l’app garde tout et dit que ça attend', async () => {
    const p = await personne()
    panne = () => 'aller'
    await remplir(p.t)
    expect(await synchro(p.t)).toEqual({ quoi: 'attente', raison: 'reseau' })
    expect((await lire(p.t)).historique).toHaveLength(sauvegarde().historique.length)
  })
})

describe('des versions différentes de l’app', () => {
  it('le nom donné à un exercice de l’app arrive sur l’autre téléphone ; une app plus ancienne n’y touche pas', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const b = await neuf(p.code); await synchro(b)
    const d = await lire(p.t)
    await ecrire(p.t, renommerExercice({ ...VIDE, ...d }, 'developpe', 'Couché à moi')); await synchro(p.t)
    const fiche = (await surServeur()).find((x) => x.cle === 'exercice/developpe')! as unknown as S.Recue
    expect(JSON.parse(fiche.contenu!)).toEqual({ id: 'developpe', nom: 'Couché à moi' })
    expect(await sur(b, () => S.recevoir(p.id, [fiche], fiche.rev, FORMAT - 1))).toMatchObject({ changees: 0, illisibles: 1 })
    await sur(b, () => S.debloquer(p.id, FORMAT))
    await synchro(b)
    for (const t of [p.t, b]) expect(catalogue((await lire(t)).perso).get('developpe')!.nom).toBe('Couché à moi')
  })
  it('un match prévu et un vendredi enlevé arrivent sur l’autre téléphone ; une app plus ancienne attend', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const b = await neuf(p.code); await synchro(b)
    const jour = plusJours(temps, 40), avant = (await lire(p.t)).sport
    let m = poserDate(poserRendezVous(avant, sportDe('basket'), [numeroJour(jour)], temps), { ...sportDe('basket'), genre: 'match' }, jour, temps)
    m = enleverSport(m, journeeSport(m, [], jour).prevues.find((x) => !x.une)!, false, temps)
    expect([m.dates, m.exceptions].map((x) => x?.length)).toEqual([1, 1])
    await ecrire(p.t, { sport: m }); await synchro(p.t)
    const fiche = (await surServeur()).find((x) => x.cle === 'reglage/sport')! as unknown as S.Recue
    // la version d'avant ne connaît pas les dates : elle n'y touche pas
    expect(await sur(b, () => S.recevoir(p.id, [fiche], fiche.rev, FORMAT - 1))).toMatchObject({ changees: 0, illisibles: 1 })
    await sur(b, () => S.debloquer(p.id, FORMAT))
    await synchro(b)
    for (const t of [p.t, b]) expect((await lire(t)).sport).toEqual(m)
  })
  it('un sport ajouté depuis attend la mise à jour de l’autre téléphone, sans être perdu ni abîmé', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const b = await neuf(p.code); await synchro(b)
    const f = noterSport(sportDe('tennis'), temps, temps, 1, 'tennis1')
    await ecrire(p.t, { seances: [f] }); await synchro(p.t)
    const fiche = (await surServeur()).find((x) => x.cle === 'seance/tennis1')! as unknown as S.Recue
    expect(fiche.format).toBe(FORMAT)
    // l'autre téléphone a encore l'app d'avant les 24 sports
    expect(await sur(b, () => S.recevoir(p.id, [fiche], fiche.rev, FORMAT - 1))).toMatchObject({ changees: 0, illisibles: 1 })
    expect((await lire(b)).historique.some((x) => x.id === 'tennis1')).toBe(false)
    await sur(b, () => S.debloquer(p.id, FORMAT))
    await synchro(b); await synchro(p.t)
    for (const t of [p.t, b]) expect((await lire(t)).historique.find((x) => x.id === 'tennis1')?.sport).toEqual(f.sport)
  })
  it('ce qu’une app plus récente a écrit n’est ni lu de travers ni écrasé, et arrive après la mise à jour', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const b = await neuf(p.code); await synchro(b)
    const f = (await lire(b)).historique[0], cle = `seance/${f.id}`
    await env.BASE.prepare('UPDATE comptes SET rev = rev + 1').run()
    await env.BASE.prepare('UPDATE fiches SET format = ?, contenu = ?, rev = (SELECT rev FROM comptes) WHERE cle = ?').bind(FORMAT + 1, JSON.stringify({ ...f, nom: 'Du futur', champ: 1 }), cle).run()
    expect((await synchro(b)).quoi).toBe('maj')
    expect((await lire(b)).historique.find((x) => x.id === f.id)!.nom).toBe(f.nom)
    // changée ici aussi : elle attend, sans rien écraser
    await ecrire(b, { seances: [{ ...f, nom: 'D’ici' }, { ...f, id: 'neuve' }] })
    expect((await synchro(b)).quoi).toBe('maj')
    expect((await surServeur()).find((x) => x.cle === cle)!.contenu).toContain('Du futur')
    expect((await surServeur()).map((x) => x.cle)).toContain('seance/neuve')
    // l'app est à jour : le format est connu
    await env.BASE.prepare('UPDATE fiches SET format = ?').bind(FORMAT).run()
    await sur(b, async () => { await S.debloquer(p.id, FORMAT + 1) })
    expect((await synchro(b)).quoi).toBe('ajour')
    expect((await lire(b)).historique.find((x) => x.id === f.id)!.nom).toBe('D’ici')
    expect((await surServeur('versions')).map((x) => x.contenu).join()).toContain('Du futur')
  })
  it('un compte d’avant attend que la personne active la synchronisation', async () => {
    const p = await personne('Léa', 1), t = await neuf(p.code)
    await remplir(t)
    demandes = 0
    expect((await synchro(t)).quoi).toBe('accord')
    expect([demandes, await surServeur()]).toEqual([0, []])
    await sur(t, () => M.activer(p.id))
    expect(M.etatActuel().quoi).toBe('ajour')
    expect((await surServeur()).length).toBeGreaterThan(5)
  })
})

describe('au hasard', () => {
  /** Un hasard qui se rejoue. */
  const hasard = (g: number) => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648 }
  it('trois téléphones, des coupures, des changements partout : tout finit pareil et aucune séance ne disparaît', async () => {
    for (let graine = 1; graine <= Number(process.env.GRAINES ?? 4); graine++) {
      const h = hasard(graine), de = <T,>(l: T[]) => l[Math.floor(h() * l.length)]
      const p = await personne()
      await remplir(p.t); await synchro(p.t)
      const tels = [p.t, await neuf(p.code), await neuf(p.code)]
      for (const t of tels) await synchro(t)
      const creees = new Set((await lire(p.t)).historique.map((x) => x.id)), supprimees = new Set<string>()
      // chaque nom écrit doit se retrouver, sauf si quelqu'un l'a remplacé ou supprimé en le voyant
      const ecrits = new Set<string>(), vus = new Set<string>(), base = (x: string) => x.replace(/ \(autre version\)$/, '')
      let n = 0
      for (let pas = 0; pas < 40; pas++) {
        const t = de(tels), d = await lire(t), quoi = h()
        if (quoi < 0.2) { const id = `n${graine}x${n++}`; creees.add(id); ecrits.add(`c${n}`); await ecrire(t, { seances: [{ ...sauvegarde().historique[0], id, nom: `c${n}` }] }) }
        else if (quoi < 0.35 && d.historique.length) { const f = de(d.historique); ecrits.add(`m${++n}`); vus.add(f.nom); await ecrire(t, { seances: [{ ...f, nom: `m${n}` }] }) }
        else if (quoi < 0.42 && d.historique.length) { const f = de(d.historique); supprimees.add(f.id); vus.add(f.nom); await ecrire(t, { supprimer: [f.id] }) }
        else if (quoi < 0.5 && d.programme) { vus.add(base(d.programme.nom)); ecrits.add(`p${++n}`); await ecrire(t, { programme: { ...d.programme, nom: `p${n}` } }) }
        else if (quoi < 0.55 && d.autres.length) { vus.add(base(d.autres[0].nom)); await ecrire(t, { autres: d.autres.slice(1) }) }
        else if (quoi < 0.6) { ecrits.add(`q${++n}`); await ecrire(t, { autres: [...d.autres, dupliquer(sauvegarde().programme!, `q${n}`, temps)] }) }
        else {
          demandes = 0
          const k = Math.floor(h() * 5), sens = h() < 0.5 ? 'aller' : 'retour'
          if (h() < 0.5) panne = (i) => (i === k ? sens : null)
          await synchro(t)
          panne = () => null
        }
      }
      for (let i = 0; i < 4; i++) for (const t of tels) await synchro(t)
      const l = await Promise.all([lire(tels[0])]).then(async ([a]) => [a, await lire(tels[1]), await lire(tels[2])])
      expect(new Set(l.map((d) => vu(d))).size, `graine ${graine}`).toBe(1)
      const ids = l[0].historique.map((x) => x.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const id of creees) if (!supprimees.has(id)) expect(ids, `graine ${graine}`).toContain(id)
      const restent = new Set([...l[0].historique, ...l[0].autres, ...(l[0].programme ? [l[0].programme] : []), ...(await surServeur('versions')).map((x) => JSON.parse(x.contenu) as { nom: string })].map((x) => base(x.nom)))
      expect([...ecrits].filter((x) => !vus.has(x) && !restent.has(x)), `graine ${graine}`).toEqual([])
      // ce que voit un téléphone neuf est pareil
      const t = await neuf(p.code)
      await synchro(t)
      expect(vu(await lire(t))).toBe(vu(l[0]))
      expect(await sur(t, () => lireCle('proprietaire'))).toEqual({ id: p.id, surnom: p.surnom })
      await vider(env)
    }
  }, 120_000)
  it('un téléphone vide n’efface jamais le compte', async () => {
    const p = await personne()
    await remplir(p.t); await synchro(p.t)
    const n = (await surServeur()).length, t = await neuf(p.code)
    expect(await lire(t)).toEqual(VIDE)
    await synchro(t); await synchro(t)
    expect(await surServeur()).toHaveLength(n)
    expect((await surServeur()).every((x) => x.contenu !== null)).toBe(true)
  })
})
