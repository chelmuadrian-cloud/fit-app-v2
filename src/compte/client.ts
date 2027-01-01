/**
 * Le compte, facultatif. Rien ici n'est nécessaire à l'app : sans réseau ou sans compte, tout marche pareil.
 * Les jetons sont courts et révocables, car les autres apps du même domaine pourraient les lire.
 */
import type { Choix, Visibilite } from '../amis/vitrine'
import { useSyncExternalStore } from 'react'
import { attendre, avec, ecrireCle, enFile, lireCle } from '../donnees/base'
import { ESSAI, PREFIXE } from '../identite'
import type { Envoi, Recue, Reponse, VersionPerdue } from '../synchro/stock'
import type { Avis, AvisRecu } from './avis'
import { ACCORD, nouveauCode } from './codes'

/** L'adresse du serveur. Vide, l'app ne montre aucun compte : c'est le cas de la version d'essai. VITE_SERVEUR sert aux tests. */
export const SERVEUR: string = import.meta.env.VITE_SERVEUR ?? (ESSAI ? '' : 'https://fit-app-v2.fit-app-on.workers.dev')

/** accord : la version de « Tes données » acceptée. corps : l'âge, la taille et le poids partent aussi. cle : au moins une clé d'accès ouvre ce compte. */
export type Compte = { id: string; surnom: string; admin: boolean; accord?: number; corps?: boolean; cle?: boolean }
/**
 * Ce que ce téléphone garde du compte.
 * aNoter : le code de secours, jusqu'à ce que la personne dise l'avoir noté. aEnvoyer : un nouveau code dont le serveur n'a pas confirmé la réception.
 */
export type Connexion = { compte: Compte; jeton: string; renouvellement: string; fin: number; vuLe: number; aNoter?: string; aEnvoyer?: string }
type Recu = { compte: Compte; jeton: string; renouvellement: string; fin: number }

export type Raison = 'partage-modifie' | 'reseau' | 'code-inconnu' | 'trop-d-essais' | 'deconnecte' | 'acces-expire' | 'autre-compte' | 'accord' | 'complet' | 'inscriptions-pleines' | 'cercle-plein' | 'trop-d-avis' | 'invalide' | 'panne'
  | 'cle-inconnue' | 'defi-expire' | 'trop-de-cles' | 'cle-annulee' | 'cle-deja' | 'cle-impossible' | 'suppression-incertaine'
export class Echec extends Error {
  constructor(readonly raison: Raison) { super(raison) }
}
export const MESSAGES: Record<Raison, string> = {
  'partage-modifie': 'Le partage a changé sur un autre appareil. Vérifie tes choix avant de réessayer.',
  reseau: 'Pas de réseau. Réessaie plus tard.',
  'code-inconnu': 'Ce code ne marche pas. Vérifie-le, ou demande-en un autre.',
  'trop-d-essais': 'Trop d’essais. Réessaie dans une heure.',
  deconnecte: 'Ce téléphone est déconnecté. Reconnecte-toi dans Compte.',
  'suppression-incertaine': 'Suppression non confirmée. Vérifie ta connexion et l’état du compte avant de réessayer.',
  'acces-expire': 'Le serveur a un problème. Réessaie plus tard.',
  'autre-compte': 'Ce téléphone a changé de compte. Réessaie.',
  accord: 'Accepte d’abord le texte « Tes données ».',
  complet: 'Tu as déjà dix invitations en attente. Annules-en une.',
  'inscriptions-pleines': 'Les inscriptions sont complètes. Ton invitation reste valable jusqu’à son expiration.',
  'cercle-plein': 'Ta ville a atteint sa limite de contacts.',
  'trop-d-avis': 'Cinq avis par jour, c’est le maximum. Celui-ci partira demain.',
  invalide: 'Le serveur n’a pas compris. Mets l’app à jour, puis réessaie.',
  panne: 'Le serveur a un problème. Réessaie plus tard.',
  'cle-inconnue': 'Cette clé n’ouvre aucun compte. Essaie avec ton code de secours.',
  'defi-expire': 'Trop long. Réessaie.',
  'trop-de-cles': 'Tu as déjà dix clés. Enlèves-en une.',
  'cle-annulee': 'Annulé, ou aucune clé sur ce téléphone.',
  'cle-deja': 'Ce téléphone a déjà une clé pour ton compte.',
  'cle-impossible': 'Ce téléphone ne sait pas garder de clé. Ton code de secours suffit.',
}
export const raison = (e: unknown): Raison => (e instanceof Echec ? e.raison : 'panne')

/* ---- Ce que le téléphone garde ---- */
/** COUPE : ce téléphone a été déconnecté par le serveur, pas par la personne. On le lui dit jusqu'à ce qu'elle revienne. */
const CLE = 'compte', ATTENTE = 'compte-attente', COUPE = 'compte-coupe'
let actuelle: Connexion | null = null
let coupe = false
const ecoutent = new Set<() => void>()
const montrer = (c: Connexion | null, x: boolean) => {
  actuelle = c
  coupe = x
  ecoutent.forEach((f) => f())
}
const ecouter = (f: () => void) => { ecoutent.add(f); return () => ecoutent.delete(f) }
export const useConnexion = () => useSyncExternalStore(ecouter, () => actuelle)
export const useCoupe = () => useSyncExternalStore(ecouter, () => coupe)

const lire = async (): Promise<Connexion | null> => {
  const c = (await lireCle(CLE)) as Connexion | undefined
  return c && typeof c.jeton === 'string' && typeof c.renouvellement === 'string' && typeof c.compte?.surnom === 'string' ? c : null
}
const garder = async (c: Connexion | null, x = false, attendu?: string) => {
  // L'autre fenêtre a pu changer de compte pendant une réponse réseau.
  await enFile(() => avec('readwrite', async (r) => {
    if (attendu && (await attendre(r.get(CLE)))?.compte?.id !== attendu) throw new Echec('autre-compte')
    await (c ? attendre(r.put(c, CLE)) : attendre(r.delete(CLE)))
    await (x ? attendre(r.put(true, COUPE)) : attendre(r.delete(COUPE)))
  }))
  montrer(c, x)
}
/** Une seule chose à la fois, même avec l'app ouverte deux fois : un jeton de renouvellement ne sert qu'une fois. */
let suite: Promise<unknown> = Promise.resolve()
function seul<T>(faire: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request(`${PREFIXE}compte`, faire) as Promise<T>
  const r = suite.then(faire)
  suite = r.catch(() => {})
  return r
}

/* ---- Parler au serveur ---- */
async function appeler<T = object>(methode: string, chemin: string, corps?: object, jeton?: string): Promise<T> {
  const arret = new AbortController(), t = setTimeout(() => arret.abort(), 15_000)
  let r: Response, x: { erreur?: string }
  try {
    r = await fetch(SERVEUR + chemin, {
      method: methode, signal: arret.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      headers: { ...(corps && { 'Content-Type': 'application/json' }), ...(jeton && { Authorization: `Bearer ${jeton}` }) },
      ...(corps && { body: JSON.stringify(corps) }),
    })
    x = await r.json()
  } catch {
    throw new Echec('reseau')
  } finally {
    clearTimeout(t)
  }
  if (r.ok) return x as T
  throw new Echec(x.erreur && Object.hasOwn(MESSAGES, x.erreur) ? (x.erreur as Raison) : 'panne')
}
const depuis = ({ compte, jeton, renouvellement, fin }: Recu): Connexion => ({ compte, jeton, renouvellement, fin, vuLe: Date.now() })

/** vu : le jeton qu'on croit bon. Si une autre fenêtre l'a déjà changé, on prend le sien. */
const renouveler = (vu: string): Promise<Connexion> => seul(async () => {
  const c = await lire()
  if (!c) throw new Echec('deconnecte')
  if (c.renouvellement !== vu) return c
  try {
    // le nouveau jeton est écrit avant de servir : si l'app se ferme ici, l'ancien marche encore
    const neuve = { ...c, ...depuis(await appeler<Recu>('POST', '/v1/renouveler', { renouvellement: vu })) }
    if (neuve.compte.id !== c.compte.id) throw new Echec('autre-compte')
    await garder(neuve, false, c.compte.id)
    return neuve
  } catch (e) {
    if (raison(e) === 'deconnecte') await garder(null, true, c.compte.id)
    throw e
  }
})
/** pour : le compte attendu. Si quelqu'un d'autre s'est connecté entre-temps, rien ne part. */
async function avecCompte<T = object>(methode: string, chemin: string, corps?: object, pour?: string): Promise<T> {
  let c = await lire()
  if (!c) throw new Echec('deconnecte')
  if (pour && c.compte.id !== pour) throw new Echec('autre-compte')
  if (c.fin - 60_000 < Date.now()) {
    c = await renouveler(c.renouvellement)
    if (pour && c.compte.id !== pour) throw new Echec('autre-compte')
  }
  try {
    return await appeler<T>(methode, chemin, corps, c.jeton)
  } catch (e) {
    if (raison(e) !== 'acces-expire') throw e
    c = await renouveler(c.renouvellement)
    if (pour && c.compte.id !== pour) throw new Echec('autre-compte')
    return appeler<T>(methode, chemin, corps, c.jeton)
  }
}

/* ---- Entrer ---- */
/** Qui a envoyé ce lien. Le regarder ne l'use pas. null : personne, c'est le tout premier compte. */
export const lireInvitation = async (invitation: string) => (await appeler<{ de: { id: string; surnom: string } | null }>('POST', '/v1/invitation', { invitation })).de
/** Le code de secours est fabriqué ici et gardé avant l'envoi : si la réponse se perd, la même invitation retrouve le compte déjà créé. */
export const inscrire = (invitation: string, surnom?: string): Promise<void> => seul(async () => {
  const avant = (await lireCle(ATTENTE)) as { invitation: string; secours: string } | undefined
  const repris = avant?.invitation === invitation
  const secours = repris ? avant.secours : nouveauCode('secours')
  if (!repris) await ecrireCle(ATTENTE, { invitation, secours })
  const recu = await appeler<Recu>('POST', '/v1/inscription', { invitation, secours, accord: ACCORD, ...(surnom && { surnom }) })
    .catch((e) => { if (repris && raison(e) === 'code-inconnu') return appeler<Recu>('POST', '/v1/connexion', { secours }); throw e })
  await garder({ ...depuis(recu), aNoter: secours })
  await ecrireCle(ATTENTE, null)
})
export const connecter = (secours: string): Promise<void> => seul(async () => {
  await garder(depuis(await appeler<Recu>('POST', '/v1/connexion', { secours })))
  await ecrireCle(ATTENTE, null)
})
/** Ce que la clé doit signer, choisi par le serveur. */
export const poserDefi = async () => (await appeler<{ defi: string }>('POST', '/v1/connexion/defi', {})).defi
export const connecterCle = (signe: { cle: string; client: string; donnees: string; signature: string }): Promise<void> => seul(async () => {
  await garder(depuis(await appeler<Recu>('POST', '/v1/connexion/cle', signe)))
  await ecrireCle(ATTENTE, null)
})

/* ---- Son compte ---- */
const noter = (x: Partial<Connexion>) => seul(async () => {
  const c = await lire()
  if (c) await garder({ ...c, ...x })
})
/** Le code est gardé : le téléphone l'oublie. Le serveur retient le jour, pour aider à retrouver la capture d'écran ; sans réseau, tant pis. */
export async function codeNote(): Promise<void> {
  await noter({ aNoter: undefined })
  void avecCompte('POST', '/v1/compte/secours/note', {}).catch(() => {})
}
/** Annule l'ancien code et déconnecte les autres téléphones. Le même code repart tant que le serveur n'a pas répondu. */
export async function nouveauSecours(): Promise<void> {
  const secours = (await lire())?.aEnvoyer ?? nouveauCode('secours')
  await noter({ aEnvoyer: secours })
  await avecCompte('POST', '/v1/compte/secours', { secours })
  await noter({ aEnvoyer: undefined, aNoter: secours })
}
export const exporterCompte = (id?: string) => avecCompte('GET', '/v1/compte', undefined, id)
export async function supprimerCompte(id: string): Promise<void> {
  const reponse = await avecCompte<{ supprime: string }>('DELETE', `/v1/compte?compte=${encodeURIComponent(id)}`, undefined, id)
    .catch((e) => {
      if (raison(e) === 'reseau') throw new Echec('suppression-incertaine')
      throw e
    })
  if (reponse?.supprime !== id) throw new Echec('suppression-incertaine')
  await seul(() => garder(null, false, id))
}
/** Efface la connexion du téléphone, puis prévient le serveur s'il est joignable. faire : ce qui s'efface en même temps. */
export async function oublier(faire: () => Promise<void> = async () => {}): Promise<void> {
  const c = await seul(async () => {
    const x = await lire().catch(() => null)
    await faire()
    await garder(null)
    return x
  })
  if (c && SERVEUR) void appeler('POST', '/v1/deconnexion', { renouvellement: c.renouvellement }).catch(() => {})
}
/** À l'ouverture, une fois par jour au plus : la connexion reste bonne tant qu'on se sert de l'app. Sans réseau, rien ne se passe. */
export async function entretenir(): Promise<void> {
  if (!SERVEUR) return
  try {
    const c = await lire()
    montrer(c, !c && (await lireCle(COUPE)) === true)
    if (!c) return
    if (c.aEnvoyer) await nouveauSecours()
    else if (Date.now() - c.vuLe > 86_400_000) await renouveler(c.renouvellement)
  } catch { /* on réessaiera à la prochaine ouverture */ }
}

/* ---- La synchronisation : seulement le transport, les décisions sont dans synchro/ ---- */
export type Page = { fiches: Recue[]; suite: boolean; jusqua: number; corps: boolean }
export type Ancienne = { id: string; cle: string; le: number; format: number; contenu: string; raison: 'supprimee' | 'remplacee'; gardeLe: number }
export const lirePage = (id: string, depuis: number) => avecCompte<Page>('GET', `/v1/fiches?compte=${encodeURIComponent(id)}&depuis=${depuis}`, undefined, id)
export const envoyerLot = (id: string, fiches: Envoi[], versions: VersionPerdue[]) => avecCompte<Reponse & { corps: boolean }>('POST', '/v1/fiches', { compte: id, fiches: fiches.map(({ n: _, ...f }) => f), versions }, id)
export type PageAnciennes = { versions: Ancienne[]; suite: boolean }
export async function lirePageAnciennes(id: string, apres?: Ancienne): Promise<PageAnciennes> {
  const curseur = apres ? `&gardeLe=${apres.gardeLe}&apres=${encodeURIComponent(apres.id)}` : ''
  const page = await avecCompte<PageAnciennes>('GET', `/v1/versions?compte=${encodeURIComponent(id)}${curseur}`, undefined, id)
  // Une réponse de l'ancien serveur plafonnée à 100 ne prouve pas que l'export est complet.
  if (!apres && page.suite === undefined && page.versions.length < 100) return { versions: page.versions, suite: false }
  if (typeof page.suite !== 'boolean' || (page.suite && !page.versions.length)) throw new Echec('panne')
  let precedente = apres
  for (const v of page.versions) {
    if (precedente && (v.gardeLe > precedente.gardeLe || (v.gardeLe === precedente.gardeLe && v.id <= precedente.id))) throw new Echec('panne')
    precedente = v
  }
  return page
}
/** L'export ne produit rien si une page manque. */
export async function lireAnciennes(id: string): Promise<Ancienne[]> {
  const toutes: Ancienne[] = []
  for (;;) {
    const page = await lirePageAnciennes(id, toutes.at(-1))
    toutes.push(...page.versions)
    if (!page.suite) return toutes
  }
}
const noterCompte = (id: string, x: Partial<Compte>) => seul(async () => {
  const c = await lire()
  if (c?.compte.id === id) await garder({ ...c, compte: { ...c.compte, ...x } })
})
/** La personne a relu « Tes données » et veut synchroniser. */
export async function accepter(id: string): Promise<void> {
  await noterCompte(id, await avecCompte<{ accord: number }>('POST', '/v1/compte/accord', { accord: ACCORD }, id))
}
export async function changerCorps(id: string, oui: boolean): Promise<void> {
  await noterCompte(id, await avecCompte<{ corps: boolean }>('POST', '/v1/compte/corps', { oui }, id))
}
export async function changerSurnom(id: string, surnom: string): Promise<void> {
  await noterCompte(id, await avecCompte<{ surnom: string }>('POST', '/v1/compte/surnom', { surnom }, id))
}
/* ---- Ses clés d'accès ---- */
export type Cles = { cles: { id: string; cle: string; creeLe: number; vueLe: number }[]; secours: { creeLe: number; noteLe: number | null } | null }
export async function lireCles(id: string): Promise<Cles> {
  const x = await avecCompte<Cles>('GET', '/v1/cles', undefined, id)
  await noterCompte(id, { cle: x.cles.length > 0 })
  return x
}
export async function ajouterCle(id: string, x: { cle: string; publique: string; algo: number }): Promise<void> {
  await avecCompte('POST', '/v1/cles', x, id)
  await noterCompte(id, { cle: true })
}
export async function enleverCle(id: string, cle: string): Promise<void> {
  const { reste } = await avecCompte<{ reste: number }>('DELETE', `/v1/cles/${cle}`, undefined, id)
  await noterCompte(id, { cle: reste > 0 })
}
/** Un autre téléphone du même compte a changé ce choix. */
export const noterCorps = (id: string, corps: boolean) => noterCompte(id, { corps })
export const lireConnexion = lire

/* ---- Mes amis ---- */
export type CercleRecu = { visibilite: Visibilite; amis: { id: string; surnom: string; depuis: number; vitrine: unknown }[]; invitations: { id: string; surnom: string; expireLe: number }[]; recus: { de: string; surnom: string; seance: string; le: number }[]; donnes: { pour: string; seance: string }[] }
export const lireCercle = (pour: string) => avecCompte<CercleRecu>('GET', '/v1/cercle', undefined, pour)
export const montrerVitrine = (pour: string, vitrine: object, revision: number) => avecCompte('POST', '/v1/cercle/vitrine', { compte: pour, vitrine, revision }, pour)
export const reglerVisibilite = (pour: string, choix: Choix, revision: number) => avecCompte<Visibilite>('POST', '/v1/cercle/visibilite', { compte: pour, choix, revision }, pour)
export const cacherVitrine = (pour: string) => avecCompte<Visibilite>('DELETE', '/v1/cercle/vitrine', undefined, pour)
export const inviterAmi = (invitation: string, pour: string) => avecCompte<{ expireLe: number }>('POST', '/v1/cercle/invitations', { invitation }, pour)
export const annulerMonInvitation = (id: string, pour: string) => avecCompte('DELETE', `/v1/cercle/invitations/${id}`, undefined, pour)
export const rejoindreAmi = (invitation: string, pour: string) => avecCompte<{ ami: { id: string; surnom: string } }>('POST', '/v1/cercle/rejoindre', { invitation }, pour)
export const retirerMonAmi = (id: string, pour: string) => avecCompte('DELETE', `/v1/cercle/amis/${id}`, undefined, pour)
export const direBravo = (id: string, seance: string, pour: string) => avecCompte('POST', `/v1/cercle/amis/${id}/bravo`, { seance }, pour)

/* ---- Les avis ---- */
export const envoyerAvis = (pour: string, avis: Avis) => avecCompte('POST', '/v1/avis', { compte: pour, avis }, pour)
/** Le reste est pour l'administrateur. */
export const lireLesAvis = async () => (await avecCompte<{ avis: AvisRecu[] }>('GET', '/v1/avis')).avis
export const compterAvis = async () => (await avecCompte<{ nouveaux: number }>('GET', '/v1/avis/nouveaux')).nouveaux
export const marquerLus = (ids: string[]) => avecCompte('POST', '/v1/avis/lus', { ids })
export const traiterAvis = (id: string, traite: boolean) => avecCompte('POST', `/v1/avis/${id}`, { traite })
export const supprimerAvis = (id: string) => avecCompte('DELETE', `/v1/avis/${id}`)

/* ---- Les comptes, pour l'administrateur ---- */
export type Amis = { comptes: { id: string; surnom: string; creeLe: number; appareils: number }[]; invitations: { id: string; surnom: string; expireLe: number }[] }
export const lireAmis = () => avecCompte<Amis>('GET', '/v1/amis')
export const annulerInvitation = (id: string) => avecCompte('DELETE', `/v1/amis/invitations/${id}`)
export const secoursAmi = (id: string, secours: string) => avecCompte('POST', `/v1/amis/comptes/${id}/secours`, { secours })
export const retirerAmi = (id: string) => avecCompte('DELETE', `/v1/amis/comptes/${id}`)
