/**
 * Le serveur des comptes : un Worker Cloudflare et une base D1.
 * Il ne crée, ne renvoie et ne garde aucun code en clair : l'app les fabrique, il n'en garde que l'empreinte.
 */
import { ACCORD_AMIS, ACCORD_SYNCHRO, lireCode, SURNOM_MAX, type Genre } from '../../src/compte/codes.ts'
import { annulerMonInvitation, bravo, cacher, effacerCercle, inviterAmi, lier, LIMITES, lireCercle, lireInvitation, montrer as montrerVitrine, nettoyerCercle, reglerVisibilite, rejoindre, retirer } from './cercle.ts'
import { compterAvis, effacerAvis, envoyerAvis, lireLesAvis, marquerLus, mesAvis, supprimerAvis, traiterAvis } from './avis.ts'
import { ajouterCle, connexionCle, effacerCles, enleverCle, lireCles, mesCles, nettoyerDefis, noterSecours, poserDefi } from './cles.ts'
import { enleverSoutien, lireSoutien, poserSoutien } from './soutien.ts'
import { compterService, expiration, purger } from './entretien.ts'
import { envoyer, lireFiches, lireVersions, changerCorps, FICHES_CORPS_MAX, VERSIONS_JOURS } from './fiches.ts'

/* ---- La base : le strict nécessaire de D1 ---- */
export type Resultat<T> = { results: T[]; meta: { changes: number } }
export type Demande = { bind: (...x: unknown[]) => Demande; first: <T>() => Promise<T | null>; all: <T>() => Promise<Resultat<T>>; run: () => Promise<Resultat<unknown>> }
export type Base = { prepare: (sql: string) => Demande; batch: <T>(l: Demande[]) => Promise<Resultat<T>[]> }
/** CODE_ADMIN : un secret posé dans Cloudflare. Il crée le compte administrateur, une seule fois. */
export type Env = { BASE: Base; ORIGINES: string; CODE_ADMIN?: string }

const MINUTE = 60_000, HEURE = 60 * MINUTE, JOUR = 24 * HEURE
export const DUREES = { jeton: HEURE, appareil: 60 * JOUR, invitation: 14 * JOUR, essais: HEURE, defi: 10 * MINUTE }
export const ESSAIS_MAX = 10
const CORPS_MAX = 4096
const UUID = '([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})'

export class Refus extends Error {
  constructor(readonly statut: number, readonly code: string) { super(code) }
}

/* ---- Empreintes et jetons ---- */
/** Les codes et les jetons sont tirés au hasard et assez longs : SHA-256 suffit, sans calcul lent. Le genre évite de prendre l'un pour l'autre. */
export async function empreinte(genre: Genre | 'jeton' | 'renouvellement' | 'reseau' | 'defi', x: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${genre}:${x}`)))
  return Array.from(h, (o) => o.toString(16).padStart(2, '0')).join('')
}
const nouveauJeton = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
/** Le jeton de renouvellement porte l'identifiant de l'appareil : un vieux jeton qui revient désigne l'appareil à déconnecter. */
async function nouveauxJetons(t: number, appareil: string) {
  const jeton = nouveauJeton(), renouvellement = `${appareil}.${nouveauJeton()}`
  return { rendre: { jeton, renouvellement, fin: t + DUREES.jeton }, e: { jeton: await empreinte('jeton', jeton), renouvellement: await empreinte('renouvellement', renouvellement) } }
}

/** Une box ou un téléphone en IPv6 change d'adresse dans son bloc de 64 bits : on compte par bloc. */
export function reseau(ip: string): string {
  if (!ip.includes(':')) return ip
  const [a, b] = ip.toLowerCase().split('::')
  const debut = a ? a.split(':') : [], fin = b ? b.split(':') : []
  const tout = b === undefined ? debut : [...debut, ...Array(Math.max(0, 8 - debut.length - fin.length)).fill('0'), ...fin]
  return tout.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':')
}

/* ---- Qui demande ---- */
type Appareil = { id: string; compte: string; surnom: string; admin: number; accord: number; corps: number }
export type Contexte = { env: Env; base: Base; t: number; ip: string; corps: Record<string, unknown>; qui: Appareil; cible: string; question: URLSearchParams }

async function reconnaitre(base: Base, entete: string | null, t: number): Promise<Appareil> {
  const jeton = /^Bearer ([\w-]{43})$/.exec(entete ?? '')?.[1]
  if (!jeton) throw new Refus(401, 'acces-expire')
  const a = await base.prepare('SELECT a.id, a.compte, a.confirme, c.surnom, c.admin, c.accord, c.corps FROM appareils a JOIN comptes c ON c.id = a.compte WHERE a.jeton = ? AND a.jeton_fin > ? AND a.expire_le > ?')
    .bind(await empreinte('jeton', jeton), t, t).first<Appareil & { confirme: number }>()
  if (!a) throw new Refus(401, 'acces-expire')
  // le nouveau jeton est bien arrivé : celui d'avant ne vaut plus rien
  if (!a.confirme) await base.prepare('UPDATE appareils SET confirme = 1 WHERE id = ?').bind(a.id).run()
  return { id: a.id, compte: a.compte, surnom: a.surnom, admin: a.admin, accord: a.accord, corps: a.corps }
}

/** Compte l'essai avant de vérifier le code, pour que mille demandes en même temps ne passent pas. Un code juste ne compte pas. */
export async function essayer<T>({ base, t, ip }: Contexte, faire: () => Promise<T | null>): Promise<T> {
  const cle = await empreinte('reseau', reseau(ip))
  const deja = await base.prepare('SELECT nombre FROM essais WHERE cle = ? AND fin > ?').bind(cle, t).first<{ nombre: number }>()
  if (deja && deja.nombre >= ESSAIS_MAX) throw new Refus(429, 'trop-d-essais')
  const e = await base.prepare(`INSERT INTO essais (cle, nombre, fin) VALUES (?1, 1, ?2)
    ON CONFLICT (cle) DO UPDATE SET nombre = CASE WHEN fin > ?3 THEN nombre + 1 ELSE 1 END, fin = CASE WHEN fin > ?3 THEN fin ELSE ?2 END RETURNING nombre`)
    .bind(cle, t + DUREES.essais, t).first<{ nombre: number }>()
  if (e!.nombre > ESSAIS_MAX) throw new Refus(429, 'trop-d-essais')
  const x = await faire()
  if (x === null) throw new Refus(403, 'code-inconnu')
  await base.batch([
    base.prepare('UPDATE essais SET nombre = nombre - 1 WHERE cle = ?').bind(cle),
    base.prepare('DELETE FROM essais WHERE nombre <= 0 OR fin <= ?').bind(t),
  ])
  return x
}

export const code = (x: unknown, genre: Genre): string => {
  const c = lireCode(x, genre)
  if (!c) throw new Refus(400, 'invalide')
  return c
}
type Compte = { id: string; surnom: string; admin: number; accord: number; corps: number; cles: number }
const COMPTE = 'c.id, c.surnom, c.admin, c.accord, c.corps, (SELECT COUNT(*) FROM cles k WHERE k.compte = c.id) AS cles'
const montrer = (c: Compte) => ({ id: c.id, surnom: c.surnom, admin: !!c.admin, accord: c.accord, corps: !!c.corps, cle: c.cles > 0 })

/* ---- Entrer ---- */
async function inscription(c: Contexte) {
  const { base, t, env } = c
  const invitation = await empreinte('invitation', code(c.corps.invitation, 'invitation'))
  const secours = await empreinte('secours', code(c.corps.secours, 'secours'))
  // la personne choisit son surnom ; une app d'avant ne l'envoie pas, on prend celui de l'invitation
  const surnom = c.corps.surnom === undefined ? null : lireSurnom(c.corps.surnom)
  const accord = c.corps.accord
  if (!Number.isInteger(accord) || (accord as number) < 1) throw new Refus(400, 'invalide')
  const id = crypto.randomUUID(), appareil = crypto.randomUUID(), j = await nouveauxJetons(t, appareil)
  const admin = lireCode(env.CODE_ADMIN, 'invitation')
  const resultat = await essayer(c, async () => {
    // tout ou rien : un code ne crée jamais deux comptes, et n'est jamais perdu sans créer le sien
    const r = await base.batch<Compte>([
      ...(admin && (await empreinte('invitation', admin)) === invitation ? [base.prepare(`INSERT INTO invitations (id, empreinte, surnom, admin, cree_le, expire_le)
        SELECT ?, ?, 'Moi', 1, ?, ? WHERE NOT EXISTS (SELECT 1 FROM comptes WHERE admin = 1)`).bind(crypto.randomUUID(), invitation, t, t + MINUTE)] : []),
      // Le plafond s'applique à l'inscription dans la transaction. Un lien reste utilisable
      // par deux membres existants, même si la dernière place vient d'être prise.
      base.prepare(`INSERT INTO comptes (id, surnom, admin, cree_le, accord, accord_le)
        SELECT ?, COALESCE(?, surnom), admin, ?, ?, ? FROM invitations WHERE empreinte = ? AND expire_le > ?
        AND (admin = 1 OR (SELECT COUNT(*) FROM comptes) < ?)`).bind(id, surnom, t, accord, t, invitation, t, LIMITES.comptes),
      // invité par quelqu'un : les deux deviennent amis
      ...lier(base, invitation, id, t),
      base.prepare('DELETE FROM invitations WHERE empreinte = ? AND EXISTS (SELECT 1 FROM comptes WHERE id = ?)').bind(invitation, id),
      base.prepare("INSERT INTO acces (id, compte, genre, empreinte, cree_le) SELECT ?, id, 'secours', ?, ? FROM comptes WHERE id = ?").bind(crypto.randomUUID(), secours, t, id),
      base.prepare('INSERT INTO appareils (id, compte, jeton, jeton_fin, renouvellement, cree_le, renouvele_le, expire_le) SELECT ?, id, ?, ?, ?, ?, ?, ? FROM comptes WHERE id = ?')
        .bind(appareil, j.e.jeton, t + DUREES.jeton, j.e.renouvellement, t, t, t + DUREES.appareil, id),
      base.prepare(`SELECT ${COMPTE} FROM comptes c WHERE c.id = ?`).bind(id),
    ])
    const cree = r.at(-1)!.results[0]
    if (!cree && await base.prepare('SELECT 1 FROM invitations WHERE empreinte = ? AND expire_le > ? AND (SELECT COUNT(*) FROM comptes) >= ?').bind(invitation, t, LIMITES.comptes).first()) {
      return 'complet' as const
    }
    return cree ? { compte: montrer(cree), ...j.rendre } : null
  })
  if (resultat === 'complet') throw new Refus(409, 'inscriptions-pleines')
  return resultat
}

/** Un nouveau téléphone sur ce compte. À n'appeler qu'une fois la personne reconnue. */
export async function ouvrir(base: Base, compte: string, t: number) {
  const id = crypto.randomUUID(), j = await nouveauxJetons(t, id)
  const [, r] = await base.batch<Compte>([
    base.prepare('INSERT INTO appareils (id, compte, jeton, jeton_fin, renouvellement, cree_le, renouvele_le, expire_le) SELECT ?, id, ?, ?, ?, ?, ?, ? FROM comptes WHERE id = ?')
      .bind(id, j.e.jeton, t + DUREES.jeton, j.e.renouvellement, t, t, t + DUREES.appareil, compte),
    base.prepare(`SELECT ${COMPTE} FROM comptes c WHERE c.id = ?`).bind(compte),
  ])
  return r.results[0] ? { compte: montrer(r.results[0]), ...j.rendre } : null
}
async function connexion(c: Contexte) {
  const secours = await empreinte('secours', code(c.corps.secours, 'secours'))
  return essayer(c, async () => {
    const a = await c.base.prepare("SELECT compte FROM acces WHERE genre = 'secours' AND empreinte = ?").bind(secours).first<{ compte: string }>()
    return a && ouvrir(c.base, a.compte, c.t)
  })
}

async function lireRenouvellement(x: unknown) {
  const appareil = typeof x === 'string' ? new RegExp(`^${UUID}\\.[\\w-]{43}$`).exec(x)?.[1] : undefined
  if (!appareil) throw new Refus(400, 'invalide')
  return { appareil, e: await empreinte('renouvellement', x as string) }
}
/** Le jeton d'avant reste bon tant que le nouveau n'a pas servi. Ensuite, s'il revient, quelqu'un l'a copié : l'appareil est déconnecté, pour tout le monde. */
async function renouveler({ base, t, corps }: Contexte) {
  const { appareil, e } = await lireRenouvellement(corps.renouvellement)
  const j = await nouveauxJetons(t, appareil)
  const a = await base.prepare(`UPDATE appareils SET jeton = ?1, jeton_fin = ?2, ancien = ?3, renouvellement = ?4, confirme = 0, renouvele_le = ?5, expire_le = ?6
    WHERE id = ?7 AND expire_le > ?5 AND (renouvellement = ?3 OR (ancien = ?3 AND confirme = 0)) RETURNING compte`)
    .bind(j.e.jeton, t + DUREES.jeton, e, j.e.renouvellement, t, t + DUREES.appareil, appareil).first<{ compte: string }>()
  if (!a) {
    await base.prepare('DELETE FROM appareils WHERE id = ?').bind(appareil).run()
    throw new Refus(401, 'deconnecte')
  }
  const compte = await base.prepare(`SELECT ${COMPTE} FROM comptes c WHERE c.id = ?`).bind(a.compte).first<Compte>()
  if (!compte) throw new Refus(401, 'deconnecte')
  return { compte: montrer(compte), ...j.rendre }
}

/** Avec le jeton de renouvellement : un téléphone peut se déconnecter même après des jours sans réseau. */
async function deconnexion({ base, corps }: Contexte) {
  const { appareil, e } = await lireRenouvellement(corps.renouvellement)
  await base.prepare('DELETE FROM appareils WHERE id = ?1 AND (renouvellement = ?2 OR (ancien = ?2 AND confirme = 0))').bind(appareil, e).run()
  return {}
}

/* ---- Son propre compte : toujours celui du jeton, jamais un identifiant reçu ---- */
type Fiche = Compte & { cree_le: number; accord_le: number }
async function exporter({ base, qui }: Contexte) {
  const [c, a, v, k] = await base.batch<unknown>([
    base.prepare(`SELECT ${COMPTE}, c.cree_le, c.accord_le FROM comptes c WHERE c.id = ?`).bind(qui.compte),
    base.prepare('SELECT id, cree_le, renouvele_le, expire_le FROM appareils WHERE compte = ? ORDER BY cree_le').bind(qui.compte),
    mesAvis(base, qui.compte),
    mesCles(base, qui.compte),
  ])
  const f = c.results[0] as Fiche
  const l = a.results as { id: string; cree_le: number; renouvele_le: number; expire_le: number }[]
  return {
    compte: { ...montrer(f), creeLe: f.cree_le, accord: { version: f.accord, le: f.accord_le } },
    appareils: l.map((x) => ({ celuiCi: x.id === qui.id, creeLe: x.cree_le, dernierRenouvellement: x.renouvele_le, expireLe: x.expire_le })),
    cles: k.results,
    avis: v.results,
  }
}
const effacerCompte = (base: Base, id: string) => [
  ...effacerCercle(base, id),
  effacerAvis(base, id),
  effacerCles(base, id),
  base.prepare('DELETE FROM versions WHERE compte = ?').bind(id),
  base.prepare('DELETE FROM fiches WHERE compte = ?').bind(id),
  base.prepare('DELETE FROM appareils WHERE compte = ?').bind(id),
  base.prepare('DELETE FROM acces WHERE compte = ?').bind(id),
  base.prepare('DELETE FROM comptes WHERE id = ?').bind(id),
]
const changerSecours = (base: Base, compte: string, e: string, t: number, garder: string) => [
  base.prepare("DELETE FROM acces WHERE compte = ? AND genre = 'secours'").bind(compte),
  base.prepare("INSERT INTO acces (id, compte, genre, empreinte, cree_le) VALUES (?, ?, 'secours', ?, ?)").bind(crypto.randomUUID(), compte, e, t),
  base.prepare('DELETE FROM appareils WHERE compte = ? AND id <> ?').bind(compte, garder),
]
async function supprimer({ base, qui, question }: Contexte) {
  // Une ancienne app n'envoie pas l'identifiant attendu. Seul le jeton désigne le compte.
  const attendu = question.get('compte')
  if (attendu !== null && attendu !== qui.compte) throw new Refus(409, 'autre-compte')
  await base.batch(effacerCompte(base, qui.compte))
  return { supprime: qui.compte }
}
async function secours({ base, qui, t, corps }: Contexte) {
  await base.batch(changerSecours(base, qui.compte, await empreinte('secours', code(corps.secours, 'secours')), t, qui.id))
  return {}
}

/** La personne a lu une nouvelle version de « Tes données ». Un accord ne redescend jamais. */
async function accorder({ base, qui, t, corps }: Contexte) {
  const a = corps.accord
  if (!Number.isInteger(a) || (a as number) < 1 || (a as number) > 1000) throw new Refus(400, 'invalide')
  await base.prepare('UPDATE comptes SET accord = ?1, accord_le = ?2 WHERE id = ?3 AND accord < ?1').bind(a, t, qui.compte).run()
  return { accord: Math.max(a as number, qui.accord) }
}

export function lireSurnom(x: unknown): string {
  const surnom = typeof x === 'string' ? x.trim() : ''
  if (!surnom || surnom.length > SURNOM_MAX) throw new Refus(400, 'invalide')
  return surnom
}
/** Chacun change le sien ; l'administrateur voit le nouveau dans « Amis ». */
async function changerSurnom({ base, qui, corps }: Contexte) {
  const surnom = lireSurnom(corps.surnom)
  await base.prepare('UPDATE comptes SET surnom = ? WHERE id = ?').bind(surnom, qui.compte).run()
  return { surnom }
}

/* ---- Les amis : l'administrateur seulement ---- */
async function amis({ base, t }: Contexte) {
  const [c, i] = await base.batch<unknown>([
    base.prepare('SELECT c.id, c.surnom, c.cree_le, (SELECT COUNT(*) FROM appareils a WHERE a.compte = c.id AND a.expire_le > ?) AS appareils FROM comptes c WHERE c.admin = 0 ORDER BY c.cree_le').bind(t),
    base.prepare('SELECT id, surnom, expire_le FROM invitations WHERE admin = 0 AND expire_le > ? ORDER BY cree_le').bind(t),
  ])
  return {
    comptes: (c.results as { id: string; surnom: string; cree_le: number; appareils: number }[]).map((x) => ({ id: x.id, surnom: x.surnom, creeLe: x.cree_le, appareils: x.appareils })),
    invitations: (i.results as { id: string; surnom: string; expire_le: number }[]).map((x) => ({ id: x.id, surnom: x.surnom, expireLe: x.expire_le })),
  }
}
async function inviter({ base, t, corps, qui }: Contexte) {
  const surnom = lireSurnom(corps.surnom)
  const e = await empreinte('invitation', code(corps.invitation, 'invitation'))
  // la même demande envoyée deux fois ne fait qu'une invitation
  await base.prepare('INSERT INTO invitations (id, empreinte, surnom, cree_le, expire_le, par) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (empreinte) DO NOTHING').bind(crypto.randomUUID(), e, surnom, t, t + DUREES.invitation, qui.compte).run()
  return { expireLe: t + DUREES.invitation }
}
async function annulerInvitation({ base, cible }: Contexte) {
  await base.prepare('DELETE FROM invitations WHERE id = ? AND admin = 0').bind(cible).run()
  return {}
}
/** Un ami, jamais l'administrateur lui-même : il passe par son propre compte. */
async function ami({ base, cible }: Contexte): Promise<string> {
  const x = await base.prepare('SELECT id FROM comptes WHERE id = ? AND admin = 0').bind(cible).first<{ id: string }>()
  if (!x) throw new Refus(404, 'introuvable')
  return x.id
}
async function secoursAmi(c: Contexte) {
  const e = await empreinte('secours', code(c.corps.secours, 'secours'))
  await c.base.batch(changerSecours(c.base, await ami(c), e, c.t, ''))
  return {}
}
async function retirerAmi(c: Contexte) {
  await c.base.batch(effacerCompte(c.base, await ami(c)))
  return {}
}

/* ---- Les routes ---- */
/** qui : « tous » sans compte, « compte » avec un jeton, « admin » pour l'administrateur. synchro, cercle : seulement après l'accord qui va avec. max : taille de la demande. */
export type Route = { methode: 'GET' | 'POST' | 'DELETE'; chemin: string; qui: 'tous' | 'compte' | 'admin'; faire: (c: Contexte) => Promise<object>; synchro?: true; cercle?: true; max?: number }
export const ROUTES: Route[] = [
  { methode: 'GET', chemin: '/v1/etat', qui: 'tous', faire: async () => ({ ok: true, partageVersionne: true }) },
  { methode: 'POST', chemin: '/v1/invitation', qui: 'tous', faire: lireInvitation },
  { methode: 'POST', chemin: '/v1/inscription', qui: 'tous', faire: inscription },
  { methode: 'POST', chemin: '/v1/connexion', qui: 'tous', faire: connexion },
  { methode: 'POST', chemin: '/v1/connexion/defi', qui: 'tous', faire: poserDefi },
  { methode: 'POST', chemin: '/v1/connexion/cle', qui: 'tous', faire: connexionCle, max: 8192 },
  { methode: 'POST', chemin: '/v1/renouveler', qui: 'tous', faire: renouveler },
  { methode: 'POST', chemin: '/v1/deconnexion', qui: 'tous', faire: deconnexion },
  { methode: 'GET', chemin: '/v1/compte', qui: 'compte', faire: exporter },
  { methode: 'DELETE', chemin: '/v1/compte', qui: 'compte', faire: supprimer },
  { methode: 'POST', chemin: '/v1/compte/secours', qui: 'compte', faire: secours },
  { methode: 'POST', chemin: '/v1/compte/secours/note', qui: 'compte', faire: noterSecours },
  { methode: 'GET', chemin: '/v1/cles', qui: 'compte', faire: lireCles },
  { methode: 'POST', chemin: '/v1/cles', qui: 'compte', faire: ajouterCle },
  { methode: 'DELETE', chemin: '/v1/cles/:id', qui: 'compte', faire: enleverCle },
  { methode: 'POST', chemin: '/v1/compte/surnom', qui: 'compte', faire: changerSurnom },
  { methode: 'POST', chemin: '/v1/compte/accord', qui: 'compte', faire: accorder },
  { methode: 'POST', chemin: '/v1/compte/corps', qui: 'compte', faire: changerCorps, synchro: true },
  { methode: 'GET', chemin: '/v1/fiches', qui: 'compte', faire: lireFiches, synchro: true },
  { methode: 'POST', chemin: '/v1/fiches', qui: 'compte', faire: envoyer, synchro: true, max: FICHES_CORPS_MAX },
  { methode: 'GET', chemin: '/v1/versions', qui: 'compte', faire: lireVersions, synchro: true },
  { methode: 'GET', chemin: '/v1/cercle', qui: 'compte', faire: lireCercle, cercle: true },
  { methode: 'POST', chemin: '/v1/cercle/visibilite', qui: 'compte', faire: reglerVisibilite, cercle: true },
  { methode: 'POST', chemin: '/v1/cercle/vitrine', qui: 'compte', faire: montrerVitrine, cercle: true, max: 12_000 },
  { methode: 'DELETE', chemin: '/v1/cercle/vitrine', qui: 'compte', faire: cacher },
  { methode: 'POST', chemin: '/v1/cercle/invitations', qui: 'compte', faire: inviterAmi, cercle: true },
  { methode: 'DELETE', chemin: '/v1/cercle/invitations/:id', qui: 'compte', faire: annulerMonInvitation },
  { methode: 'POST', chemin: '/v1/cercle/rejoindre', qui: 'compte', faire: rejoindre, cercle: true },
  { methode: 'DELETE', chemin: '/v1/cercle/amis/:id', qui: 'compte', faire: retirer },
  { methode: 'POST', chemin: '/v1/cercle/amis/:id/bravo', qui: 'compte', faire: bravo, cercle: true },
  { methode: 'GET', chemin: '/v1/soutien', qui: 'compte', faire: lireSoutien },
  { methode: 'POST', chemin: '/v1/soutien', qui: 'admin', faire: poserSoutien },
  { methode: 'DELETE', chemin: '/v1/soutien', qui: 'admin', faire: enleverSoutien },
  { methode: 'POST', chemin: '/v1/avis', qui: 'compte', faire: envoyerAvis, max: 8192 },
  { methode: 'GET', chemin: '/v1/avis', qui: 'admin', faire: lireLesAvis },
  { methode: 'GET', chemin: '/v1/avis/nouveaux', qui: 'admin', faire: compterAvis },
  { methode: 'POST', chemin: '/v1/avis/lus', qui: 'admin', faire: marquerLus, max: 25_000 },
  { methode: 'POST', chemin: '/v1/avis/:id', qui: 'admin', faire: traiterAvis },
  { methode: 'DELETE', chemin: '/v1/avis/:id', qui: 'admin', faire: supprimerAvis },
  { methode: 'GET', chemin: '/v1/amis', qui: 'admin', faire: amis },
  { methode: 'POST', chemin: '/v1/amis/invitations', qui: 'admin', faire: inviter },
  { methode: 'DELETE', chemin: '/v1/amis/invitations/:id', qui: 'admin', faire: annulerInvitation },
  { methode: 'POST', chemin: '/v1/amis/comptes/:id/secours', qui: 'admin', faire: secoursAmi },
  { methode: 'DELETE', chemin: '/v1/amis/comptes/:id', qui: 'admin', faire: retirerAmi },
]
const MOTIFS = ROUTES.map((r) => ({ r, motif: new RegExp(`^${r.chemin.replace(':id', UUID)}$`) }))

async function lireCorps(d: Request, max: number): Promise<Record<string, unknown>> {
  if (d.method !== 'POST') return {}
  if (!/^application\/json\b/.test(d.headers.get('Content-Type') ?? '') || Number(d.headers.get('Content-Length') ?? 0) > max * 4) throw new Refus(400, 'invalide')
  const texte = await d.text()
  if (texte.length > max) throw new Refus(400, 'invalide')
  try {
    const x = JSON.parse(texte)
    if (x && typeof x === 'object' && !Array.isArray(x)) return x
  } catch { /* refusé juste après */ }
  throw new Refus(400, 'invalide')
}

async function repondre(d: Request, env: Env): Promise<object> {
  const { pathname, searchParams } = new URL(d.url)
  const memes = MOTIFS.filter((x) => x.motif.test(pathname))
  const m = memes.find((x) => x.r.methode === d.method)
  if (!m) throw new Refus(memes.length ? 405 : 404, 'introuvable')
  const t = Date.now()
  const qui = m.r.qui === 'tous' ? null : await reconnaitre(env.BASE, d.headers.get('Authorization'), t)
  if (m.r.qui === 'admin' && !qui!.admin) throw new Refus(403, 'interdit')
  if ((m.r.synchro && qui!.accord < ACCORD_SYNCHRO) || (m.r.cercle && qui!.accord < ACCORD_AMIS)) throw new Refus(403, 'accord')
  return m.r.faire({ env, base: env.BASE, t, ip: d.headers.get('CF-Connecting-IP') ?? '', corps: await lireCorps(d, m.r.max ?? CORPS_MAX), qui: qui!, cible: m.motif.exec(pathname)![1] ?? '', question: searchParams })
}

export default {
  async fetch(d: Request, env: Env, execution?: { waitUntil: (fin: Promise<void>) => void }): Promise<Response> {
    const origine = d.headers.get('Origin')
    const permise = origine !== null && env.ORIGINES.split(',').includes(origine)
    const entetes: Record<string, string> = {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin',
      ...(permise && { 'Access-Control-Allow-Origin': origine, 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' }),
    }
    const rendre = (statut: number, x: object) => {
      const ancien = permise && origine === 'https://chelmuadrian-cloud.github.io'
      const panne = statut >= 500 && ['/v1/fiches', '/v1/versions'].includes(new URL(d.url).pathname)
      if (ancien || panne) {
        const noter = compterService(env.BASE, Date.now(), ancien, panne).catch(() => {})
        execution?.waitUntil(noter)
      }
      return new Response(JSON.stringify(x), { status: statut, headers: entetes })
    }
    if (origine !== null && !permise) return rendre(403, { erreur: 'interdit' })
    if (d.method === 'OPTIONS') return new Response(null, { status: 204, headers: entetes })
    try {
      return rendre(200, await repondre(d, env))
    } catch (e) {
      if (e instanceof Refus) return rendre(e.statut, { erreur: e.code })
      console.error('Erreur interne du service de comptes')
      return rendre(500, { erreur: 'panne' })
    }
  },
  /** Chaque nuit : essais, invitations, questions et appareils expirés, et ce qui a été supprimé il y a plus de 30 jours. */
  async scheduled(_: unknown, env: Env): Promise<void> {
    const t = Date.now()
    await purger(env.BASE, [
      expiration(env.BASE, 'essais', t),
      expiration(env.BASE, 'invitations', t),
      expiration(env.BASE, 'appareils', t),
      expiration(env.BASE, 'versions', t - VERSIONS_JOURS * JOUR),
      expiration(env.BASE, 'bilan_service', Math.floor(t / JOUR) - 30),
      nettoyerCercle(env.BASE, t),
      nettoyerDefis(env.BASE, t),
    ])
  },
}
