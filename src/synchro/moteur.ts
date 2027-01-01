/**
 * Le moteur de la synchronisation : quand, dans quel ordre, et quoi dire à la personne.
 * L'app ne l'attend jamais : elle écrit sur le téléphone, et ceci passe derrière.
 */
import { useSyncExternalStore } from 'react'
import * as C from '../compte/client'
import { ACCORD_SYNCHRO } from '../compte/codes'
import { FORMAT } from '../donnees/sauvegarde'
import { PREFIXE } from '../identite'
import * as S from './stock'

/**
 * eteint : pas de compte. accord : à activer. choix : des données ici et sur le compte, la personne décide.
 * attente : des choses restent à envoyer. maj : des données viennent d'une version plus récente de l'app.
 */
export type Etat =
  | { quoi: 'eteint' | 'accord' | 'encours' }
  | { quoi: 'choix'; ici: S.Situation }
  | { quoi: 'ajour'; le: number }
  | { quoi: 'attente'; raison: C.Raison }
  | { quoi: 'maj' }
let etat: Etat = { quoi: 'eteint' }
const ecoutent = new Set<() => void>()
const dire = (x: Etat) => { etat = x; ecoutent.forEach((f) => f()) }
export const useSynchro = () => useSyncExternalStore((f) => { ecoutent.add(f); return () => ecoutent.delete(f) }, () => etat)
export const etatActuel = () => etat

/** L'app relit ses données quand quelque chose est arrivé d'ailleurs. */
let relire: () => Promise<void> = async () => {}

let suite: Promise<unknown> = Promise.resolve()
/** Un seul envoi à la fois, même avec l'app ouverte deux fois. */
function seul<T>(faire: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request(`${PREFIXE}synchro`, faire) as Promise<T>
  const r = suite.then(faire)
  suite = r.catch(() => {})
  return r
}

/** Relie les données du téléphone au compte. null : c'est fait. Sinon, la personne doit choisir. */
async function rattacher(qui: S.Personne): Promise<S.Situation | null> {
  const s = await S.situation(qui.id)
  if (s.qui?.id === qui.id) return null
  if (s.vide) await S.donnerA(qui, false, false)
  else {
    // des données à personne et un compte encore vide : elles deviennent les siennes, sans question
    const vide = !s.qui && !s.tiroir && (await C.lirePage(qui.id, 0)).fiches.every((x) => x.contenu === null)
    if (!vide) return s
    await S.donnerA(qui, true, false)
  }
  await relire()
  return null
}

const TOURS = 8, LOTS = 400
async function cycle(c: C.Connexion): Promise<Etat> {
  const { id, surnom } = c.compte
  const choix = await rattacher({ id, surnom })
  if (choix) return { quoi: 'choix', ici: choix }
  await S.debloquer(id, FORMAT)
  let illisibles = 0, bloquees = 0, corps = !!c.compte.corps, reste = 0
  const entendre = async (x: boolean) => {
    if (x === corps) return
    if (!x) await S.oublierCorps(id)
    await C.noterCorps(id, x)
    corps = x
  }
  for (let tour = 0; tour < TOURS; tour++) {
    // recevoir : toutes les pages d'abord, puis une seule écriture
    const fiches: S.Recue[] = [], depart = await S.depuis(id)
    let page: C.Page, jusqua = depart
    do {
      page = await C.lirePage(id, jusqua)
      fiches.push(...page.fiches)
      jusqua = page.jusqua
    } while (page.suite)
    await entendre(page.corps)
    if (fiches.length || jusqua !== depart) {
      const r = await S.recevoir(id, fiches, jusqua, FORMAT)
      illisibles = r.illisibles
      if (r.changees) await relire()
    }
    // envoyer, lot par lot
    let a = jusqua, regles = 0
    for (let i = 0; i < LOTS; i++) {
      const lot = await S.aEnvoyer(id, corps, FORMAT)
      reste = lot.reste
      bloquees = lot.bloquees
      if (!lot.fiches.length && !lot.versions.length) break
      const rep = await C.envoyerLot(id, lot.fiches, lot.versions)
      const n = await S.accuser(id, lot, rep, FORMAT)
      a = rep.a
      await entendre(rep.corps)
      if (n) { regles += n; await relire() }
      // rien n'a avancé (des conflits qui reviennent) : mieux vaut relire d'abord
      if (!rep.acceptees.length && !rep.versions.length) break
    }
    if (!reste && !illisibles && (await S.depuis(id)) >= a) break
    if (!reste && illisibles && !regles) break
  }
  return illisibles || bloquees ? { quoi: 'maj' } : reste ? { quoi: 'attente', raison: 'panne' } : { quoi: 'ajour', le: Date.now() }
}

/** Un passage complet. Rend l'état atteint ; ne lève jamais d'erreur. */
export async function synchroniser(): Promise<Etat> {
  if (!C.SERVEUR) return etat
  await seul(async () => {
    try {
      const c = await C.lireConnexion()
      if (!c) return dire({ quoi: 'eteint' })
      if ((c.compte.accord ?? 1) < ACCORD_SYNCHRO) return dire({ quoi: 'accord' })
      if (etat.quoi !== 'choix') dire({ quoi: 'encours' })
      dire(await cycle(c))
    } catch (e) {
      const r = C.raison(e)
      // la personne a changé pendant le passage : le prochain repart de zéro
      if (e instanceof S.AutrePersonne || r === 'autre-compte') return dire({ quoi: 'attente', raison: 'panne' })
      dire(r === 'deconnecte' ? { quoi: 'eteint' } : r === 'accord' ? { quoi: 'accord' } : { quoi: 'attente', raison: r })
    }
  }).catch(() => dire({ quoi: 'attente', raison: 'panne' }))
  return etat
}

/* ---- Ce que la personne décide ---- */
export async function activer(id: string): Promise<void> {
  await C.accepter(id)
  await synchroniser()
}
/** reunir : ce qui est sur ce téléphone rejoint le compte. Sinon, c'est rangé à part. Une copie de l'état d'avant reste 30 jours. */
export async function choisir(qui: S.Personne, reunir: boolean): Promise<void> {
  await seul(() => S.donnerA({ id: qui.id, surnom: qui.surnom }, reunir, reunir))
  await relire()
  await synchroniser()
}
export async function changerSurnom(id: string, surnom: string): Promise<void> {
  await C.changerSurnom(id, surnom)
  // le nom noté avec les données de ce téléphone suit, si elles sont bien à elle
  if ((await S.situation(id)).qui?.id === id) await S.donnerA({ id, surnom }, false, false)
}
export async function changerCorps(id: string, oui: boolean): Promise<void> {
  await seul(async () => {
    await C.changerCorps(id, oui)
    if (!oui) await S.oublierCorps(id)
  })
  await synchroniser()
}
export async function supprimerCompte(id: string): Promise<void> {
  await seul(async () => {
    await C.supprimerCompte(id)
    await S.detacher(id)
  })
  dire({ quoi: 'eteint' })
  // Les données locales sont conservées, mais leur propriétaire vient de changer.
  await relire()
}
export async function remettre(id: string, x: C.Ancienne): Promise<boolean> {
  const ok = await S.remettre(id, x, FORMAT)
  if (ok) { await relire(); bientot(0) }
  return ok
}
/** Tout ce que le serveur garde de la personne, pour son export. */
export async function toutLire(id: string): Promise<{ fiches: S.Recue[]; anciennes: C.Ancienne[] }> {
  const fiches: S.Recue[] = []
  let page: C.Page, jusqua = 0
  do {
    page = await C.lirePage(id, jusqua)
    fiches.push(...page.fiches)
    jusqua = page.jusqua
  } while (page.suite)
  return { fiches, anciennes: await C.lireAnciennes(id) }
}

/* ---- Quand ---- */
const APRES_ECRITURE = 4000, ATTENTES = [20_000, 60_000, 180_000, 600_000]
let minuterie: ReturnType<typeof setTimeout> | undefined, echecs = 0, dernier = 0
let passage: Promise<void> | null = null, encore = false
/** Demandé pendant un passage : un seul de plus suivra. */
function passer(): Promise<void> {
  clearTimeout(minuterie)
  minuterie = undefined
  if (passage) { encore = true; return passage }
  passage = (async () => {
    let e: Etat
    do {
      encore = false
      dernier = Date.now()
      e = await synchroniser()
    } while (encore)
    if (e.quoi !== 'attente') echecs = 0
    // de moins en moins souvent, sauf si autre chose relance avant
    else if (minuterie === undefined) minuterie = setTimeout(() => void passer(), ATTENTES[Math.min(echecs++, ATTENTES.length - 1)])
  })().finally(() => { passage = null })
  return passage
}
function bientot(ms: number) {
  clearTimeout(minuterie)
  minuterie = setTimeout(() => void passer(), ms)
}
/** Après chaque enregistrement : on laisse passer quelques secondes, pour ne pas envoyer à chaque série. */
export const apresEcriture = () => { if (etat.quoi !== 'eteint' && etat.quoi !== 'accord' && etat.quoi !== 'choix') bientot(APRES_ECRITURE) }
/** Dès que la personne vient d'entrer, ou touche « Réessayer ». */
export const maintenant = () => passer()

export function demarrer(relireApp: () => Promise<void>): () => void {
  relire = relireApp
  if (!C.SERVEUR) return () => {}
  const revenir = () => {
    // en partant, ce qui attend part tout de suite ; en revenant, on regarde ce qui est arrivé
    if (document.visibilityState === 'hidden') { if (minuterie !== undefined) void passer() }
    else if (Date.now() - dernier > 30_000) void passer()
  }
  const reseau = () => { echecs = 0; void passer() }
  document.addEventListener('visibilitychange', revenir)
  addEventListener('online', reseau)
  void S.nettoyerTiroirs().catch(() => {})
  void passer()
  return () => {
    document.removeEventListener('visibilitychange', revenir)
    removeEventListener('online', reseau)
    clearTimeout(minuterie)
    relire = async () => {}
  }
}
