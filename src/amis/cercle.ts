/**
 * Mes amis, tels que le téléphone les connaît. La dernière réponse reste sur le téléphone : on les voit même sans réseau.
 * Rien ici ne touche aux séances ; ma vitrine part seulement si j'ai accepté, et si elle a changé.
 */
import { useSyncExternalStore } from 'react'
import * as C from '../compte/client'
import { ACCORD_AMIS } from '../compte/codes'
import { ecrireCle, lireCle, proprietaireDe, type Donnees } from '../donnees/base'
import { canon } from '../synchro/fiches'
import { estProprietaire } from '../synchro/stock'
import { maVitrine } from './ma-vitrine'
import { CHOIX, lireVitrine, type Choix, type Vitrine } from './vitrine'

export type Ami = { id: string; surnom: string; depuis: number; vitrine: Vitrine | null }
export type Bravo = { de: string; surnom: string; seance: string; le: number }
export type Cercle = { compte: string; le: number; amis: Ami[]; invitations: { id: string; surnom: string; expireLe: number }[]; recus: Bravo[]; donnes: { pour: string; seance: string }[]; choix: Choix; cache: boolean; revision: number; enAttente?: boolean; envoyee: string }
const VIDE = (compte: string): Cercle => ({ compte, le: 0, amis: [], invitations: [], recus: [], donnes: [], choix: CHOIX, cache: true, revision: -1, envoyee: '' })

const CLE = 'cercle'
let actuel: Cercle | null = null
const ecoutent = new Set<() => void>()
const poser = (c: Cercle | null) => { actuel = c; ecoutent.forEach((f) => f()) }
export const useCercle = () => useSyncExternalStore((f) => { ecoutent.add(f); return () => ecoutent.delete(f) }, () => actuel)
const garder = async (c: Cercle) => { poser(c); await ecrireCle(CLE, c) }

const peut = (c: C.Connexion | null): c is C.Connexion => !!c && (c.compte.accord ?? 1) >= ACCORD_AMIS
/** Au départ, ou quand on change de compte : jamais les amis de quelqu'un d'autre. */
async function ouvrir(id: string): Promise<Cercle> {
  if (actuel?.compte === id) return actuel
  const x = (await lireCle(CLE)) as Cercle | undefined
  const c = x && x.compte === id && Array.isArray(x.amis) ? { ...VIDE(id), ...x, amis: x.amis.map((a) => ({ ...a, vitrine: lireVitrine(a.vitrine) })) } : VIDE(id)
  poser(c)
  return c
}

let suite: Promise<unknown> = Promise.resolve()
const seul = <T>(faire: () => Promise<T>): Promise<T> => { const r = suite.then(faire); suite = r.catch(() => {}); return r }

/** Envoie ma vitrine si elle a changé, puis relit mes amis. Lève une erreur sans réseau : l'écran le dit, et montre ce qu'il connaît. */
export const actualiser = (d: Donnees): Promise<void> => seul(async () => {
  if (!C.SERVEUR) return
  const c = await C.lireConnexion()
  if (!c) return poser(null)
  const x = await ouvrir(c.compte.id)
  if (!peut(c)) return
  if (x.enAttente) await confirmer(x)
  await relireAmis(c.compte.id)
  if (actuel) await publier(d, actuel)
})
async function publier(d: Donnees, x: Cercle) {
  // Une vue antérieure au choix, même transmise par une minuterie, ne doit
  // jamais alimenter le nouveau compte. Se cacher n'envoie aucune séance.
  if (x.cache || x.enAttente || x.revision < 0 || proprietaireDe(d) !== x.compte || !await estProprietaire(x.compte)) return
  const v = maVitrine(d, x.choix)
  if (!v) return
  const texte = canon(v)
  if (texte === x.envoyee) return
  try {
    await C.montrerVitrine(x.compte, v, x.revision)
    await garder({ ...x, envoyee: texte })
  } catch (e) {
    if (C.raison(e) === 'partage-modifie') await relireAmis(x.compte)
    throw e
  }
}
async function confirmer(x: Cercle) {
  try {
    // Masquer reste possible sans connaître la dernière révision. Réafficher exige un choix à jour.
    const v = x.cache ? await C.cacherVitrine(x.compte) : await C.reglerVisibilite(x.compte, x.choix, x.revision)
    if (!Number.isSafeInteger(v.revision)) throw new C.Echec('panne')
    await garder({ ...x, ...v, enAttente: false, envoyee: '' })
  } catch (e) {
    if (C.raison(e) === 'partage-modifie') await relireAmis(x.compte, true)
    throw e
  }
}
async function relireAmis(id: string, remplacer = false) {
  const r = await C.lireCercle(id)
  if (actuel?.compte !== id) return
  const v = r.visibilite
  if (!v || !Number.isSafeInteger(v.revision)) throw new C.Echec('panne')
  const choix = actuel.enAttente && !remplacer ? {} : { ...v, enAttente: false, envoyee: v.revision === actuel.revision ? actuel.envoyee : '' }
  await garder({ ...actuel, ...choix, le: Date.now(), invitations: r.invitations, recus: r.recus, donnes: r.donnes, amis: r.amis.map((a) => ({ ...a, vitrine: lireVitrine(a.vitrine) })) })
}

let minuterie: ReturnType<typeof setTimeout> | undefined
/** Après une séance ou un achat : ma vitrine suit, sans rien dire si le réseau manque. */
export const bientot = (lire: () => Donnees | null, ms = 6000) => {
  clearTimeout(minuterie)
  minuterie = setTimeout(() => { const d = lire(); if (d) void seul(async () => { const c = await C.lireConnexion(); if (peut(c)) await publier(d, await ouvrir(c.compte.id)) }).catch(() => {}) }, ms)
}

/* ---- Ce que la personne décide ---- */
export const accepterAmis = async (d: Donnees) => { const c = await C.lireConnexion(); if (c) await C.accepter(c.compte.id); await actualiser(d) }
export const changerChoix = (d: Donnees, choix: Choix, cache: boolean) => seul(async () => {
  if (!actuel) throw new C.Echec('deconnecte')
  const demande = { ...actuel, choix, cache, enAttente: true }
  await garder(demande)
  await confirmer(demande)
  await publier(d, actuel)
})
export const inviterAmi = (invitation: string) => seul(async () => { if (!actuel) throw new C.Echec('deconnecte'); const r = await C.inviterAmi(invitation, actuel.compte); await relireAmis(actuel.compte).catch(() => {}); return r.expireLe })
export const annulerInvitation = (id: string) => seul(async () => { if (!actuel) return; await C.annulerMonInvitation(id, actuel.compte); await garder({ ...actuel, invitations: actuel.invitations.filter((i) => i.id !== id) }) })
export const rejoindre = (invitation: string) => seul(async () => { if (!actuel) throw new C.Echec('deconnecte'); const r = await C.rejoindreAmi(invitation, actuel.compte); await relireAmis(actuel.compte).catch(() => {}); return r.ami })
export const retirerAmi = (id: string) => seul(async () => { if (!actuel) return; await C.retirerMonAmi(id, actuel.compte); await garder({ ...actuel, amis: actuel.amis.filter((a) => a.id !== id), recus: actuel.recus.filter((b) => b.de !== id) }) })
export const direBravo = (ami: string, seance: string) => seul(async () => {
  if (!actuel) return
  await C.direBravo(ami, seance, actuel.compte)
  await garder({ ...actuel, donnes: [...actuel.donnes, { pour: ami, seance }] })
})
export const dejaBravo = (c: Cercle, a: Ami) => { const s = a.vitrine?.seances[0]?.cle; return !!s && c.donnes.some((b) => b.pour === a.id && b.seance === s) }
