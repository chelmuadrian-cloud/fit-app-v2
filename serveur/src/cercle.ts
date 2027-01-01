/**
 * Les amis : inviter, accepter, se voir, dire bravo.
 * On ne voit que la vitrine d'un ami accepté, jamais ses fiches. Sans le nouvel accord, on ne voit personne et personne ne nous voit.
 */
import { expiration } from './entretien.ts'
import { ACCORD_AMIS, lireCode } from '../../src/compte/codes.ts'
import { CHOIX, lireChoix, lireVitrine, VITRINE_MAX, type Visibilite } from '../../src/amis/vitrine.ts'
import { code, DUREES, empreinte, essayer, lireSurnom, Refus, type Base, type Contexte } from './comptes.ts'

export const LIMITES = { invitations: 10, amis: 60, comptes: 400 }
const BRAVOS_JOURS = 30

type Partage = { masque: number; choix_vitrine: string | null; revision_vitrine: number }
const partage = (base: Base, compte: string) => base.prepare('SELECT masque, choix_vitrine, revision_vitrine FROM comptes WHERE id = ?').bind(compte)
function visibilite(p: Partage): Visibilite {
  const choix = p.choix_vitrine === null ? CHOIX : lireChoix(JSON.parse(p.choix_vitrine))
  if (!choix) throw new Refus(409, 'partage-modifie')
  return { cache: !!p.masque, choix, revision: p.revision_vitrine }
}

type Ami = { id: string; surnom: string; depuis: number; accord: number; contenu: string | null }
export async function lireCercle({ base, qui, t }: Contexte) {
  const [p, a, i, r, d] = await base.batch<unknown>([
    partage(base, qui.compte),
    base.prepare('SELECT c.id, c.surnom, m.depuis, c.accord, v.contenu FROM amities m JOIN comptes c ON c.id = m.b LEFT JOIN vitrines v ON v.compte = m.b AND c.masque = 0 AND v.revision = c.revision_vitrine WHERE m.a = ? ORDER BY m.depuis, c.surnom, c.id').bind(qui.compte),
    base.prepare('SELECT id, surnom, expire_le AS expireLe FROM invitations WHERE par = ? AND expire_le > ? ORDER BY cree_le').bind(qui.compte, t),
    base.prepare('SELECT b.de, c.surnom, b.seance, b.le FROM bravos b JOIN comptes c ON c.id = b.de WHERE b.pour = ? AND b.le > ? ORDER BY b.le DESC LIMIT 100').bind(qui.compte, t - BRAVOS_JOURS * 86_400_000),
    base.prepare('SELECT pour, seance FROM bravos WHERE de = ? AND le > ? LIMIT 200').bind(qui.compte, t - BRAVOS_JOURS * 86_400_000),
  ])
  return {
    // un ami qui n'a pas accepté le nouveau texte reste dans la liste, sans rien montrer
    amis: (a.results as Ami[]).map((x) => ({ id: x.id, surnom: x.surnom, depuis: x.depuis, vitrine: x.accord >= ACCORD_AMIS && x.contenu ? JSON.parse(x.contenu) : null })),
    visibilite: visibilite(p.results[0] as Partage),
    invitations: i.results, recus: r.results, donnes: d.results,
  }
}

export async function montrer({ base, qui, t, corps }: Contexte) {
  // le téléphone dit pour quel compte il croit parler : s'il s'est trompé, rien n'est écrit
  if (corps.compte !== qui.compte) throw new Refus(409, 'autre-compte')
  const choix = visibilite((await partage(base, qui.compte).first<Partage>())!)
  // Les anciens clients sans révision ne peuvent écrire que tant que le choix initial n'a jamais changé.
  if (choix.cache || choix.revision !== (corps.revision ?? 0)) throw new Refus(409, 'partage-modifie')
  const v = lireVitrine(corps.vitrine, choix.choix)
  if (!v) throw new Refus(400, 'invalide')
  const texte = JSON.stringify(v)
  if (texte.length > VITRINE_MAX) throw new Refus(400, 'invalide')
  // Revérifier dans l'écriture elle-même si un masquage est arrivé entre-temps.
  const r = await base.prepare('INSERT INTO vitrines (compte, contenu, le, revision) SELECT id, ?2, ?3, ?4 FROM comptes WHERE id = ?1 AND masque = 0 AND revision_vitrine = ?4 ON CONFLICT (compte) DO UPDATE SET contenu = excluded.contenu, le = excluded.le, revision = excluded.revision').bind(qui.compte, texte, t, choix.revision).run()
  if (!r.meta.changes) throw new Refus(409, 'partage-modifie')
  return {}
}
/** Se cacher : la vitrine disparaît tout de suite, les amitiés restent. */
export async function cacher({ base, qui }: Contexte) {
  const [, , p] = await base.batch<Partage>([
    base.prepare('UPDATE comptes SET masque = 1, revision_vitrine = revision_vitrine + 1 WHERE id = ?').bind(qui.compte),
    base.prepare('DELETE FROM vitrines WHERE compte = ?').bind(qui.compte),
    partage(base, qui.compte),
  ])
  return visibilite(p.results[0])
}

/** Seule une action explicite sur la dernière version peut rendre visible.
 * Retirer l'ancienne fiche avant de changer les droits, dans le même lot D1. */
export async function reglerVisibilite({ base, qui, corps }: Contexte) {
  if (corps.compte !== qui.compte) throw new Refus(409, 'autre-compte')
  const choix = lireChoix(corps.choix), n = corps.revision
  if (!choix || typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) throw new Refus(400, 'invalide')
  const [, r] = await base.batch([
    base.prepare('DELETE FROM vitrines WHERE compte IN (SELECT id FROM comptes WHERE id = ? AND revision_vitrine = ?)').bind(qui.compte, n),
    base.prepare('UPDATE comptes SET masque = 0, choix_vitrine = ?, revision_vitrine = revision_vitrine + 1 WHERE id = ? AND revision_vitrine = ?').bind(JSON.stringify(choix), qui.compte, n),
  ])
  if (!r.meta.changes) throw new Refus(409, 'partage-modifie')
  return { choix, cache: false, revision: n + 1 }
}

/** Le nom d'une invitation envoyée par un lien : la personne choisira le sien. Une app d'avant demandait un surnom ici. */
export const SANS_NOM = 'Invité'
export async function inviterAmi({ base, t, qui, corps }: Contexte) {
  const surnom = corps.surnom === undefined ? SANS_NOM : lireSurnom(corps.surnom), e = await empreinte('invitation', code(corps.invitation, 'invitation'))
  const n = await base.prepare('SELECT (SELECT COUNT(*) FROM invitations WHERE par = ?1 AND expire_le > ?2 AND empreinte <> ?3) AS i, (SELECT COUNT(*) FROM amities WHERE a = ?1) AS a').bind(qui.compte, t, e).first<{ i: number; a: number }>()
  if (n!.i >= LIMITES.invitations) throw new Refus(409, 'complet')
  if (n!.a >= LIMITES.amis) throw new Refus(409, 'cercle-plein')
  // la même demande envoyée deux fois ne fait qu'une invitation
  await base.prepare('INSERT INTO invitations (id, empreinte, surnom, cree_le, expire_le, par) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (empreinte) DO NOTHING').bind(crypto.randomUUID(), e, surnom, t, t + DUREES.invitation, qui.compte).run()
  return { expireLe: t + DUREES.invitation }
}
export async function annulerMonInvitation({ base, qui, cible }: Contexte) {
  await base.prepare('DELETE FROM invitations WHERE id = ? AND par = ?').bind(cible, qui.compte).run()
  return {}
}

/** Qui m'invite ? Seulement pour qui a le code, et tant qu'il marche. Regarder ne l'use pas. de : null pour le tout premier compte, celui de l'administrateur. */
export async function lireInvitation(c: Contexte) {
  const e = await empreinte('invitation', code(c.corps.invitation, 'invitation'))
  const admin = lireCode(c.env.CODE_ADMIN, 'invitation'), premier = !!admin && (await empreinte('invitation', admin)) === e
  return essayer(c, async () => {
    if (premier) return (await c.base.prepare('SELECT 1 AS oui FROM comptes WHERE admin = 1').first()) ? null : { de: null }
    const i = await c.base.prepare('SELECT p.id, p.surnom FROM invitations i JOIN comptes p ON p.id = i.par WHERE i.empreinte = ? AND i.expire_le > ?').bind(e, c.t).first<{ id: string; surnom: string }>()
    return i && { de: i }
  })
}

/** L'invitation devient une amitié, dans les deux sens. À placer avant son effacement. qui : le compte qui accepte. */
export const lier = (base: Base, invitation: string, qui: string, t: number) => [
  base.prepare('INSERT INTO amities (a, b, depuis) SELECT i.par, c.id, ?3 FROM invitations i JOIN comptes p ON p.id = i.par JOIN comptes c ON c.id = ?2 WHERE i.empreinte = ?1 AND i.expire_le > ?3 AND i.par <> ?2 ON CONFLICT (a, b) DO NOTHING').bind(invitation, qui, t),
  base.prepare('INSERT INTO amities (a, b, depuis) SELECT c.id, i.par, ?3 FROM invitations i JOIN comptes p ON p.id = i.par JOIN comptes c ON c.id = ?2 WHERE i.empreinte = ?1 AND i.expire_le > ?3 AND i.par <> ?2 ON CONFLICT (a, b) DO NOTHING').bind(invitation, qui, t),
]
/** Quelqu'un qui a déjà un compte entre le code reçu : il dit oui, comme celui qui a invité. */
export async function rejoindre(c: Contexte) {
  const { base, t, qui } = c, e = await empreinte('invitation', code(c.corps.invitation, 'invitation'))
  return essayer(c, async () => {
    const i = await base.prepare('SELECT i.par, p.surnom FROM invitations i JOIN comptes p ON p.id = i.par WHERE i.empreinte = ? AND i.expire_le > ?').bind(e, t).first<{ par: string; surnom: string }>()
    if (!i || i.par === qui.compte) return null
    await base.batch([...lier(base, e, qui.compte, t), base.prepare('DELETE FROM invitations WHERE empreinte = ?').bind(e)])
    return { ami: { id: i.par, surnom: i.surnom } }
  })
}

const sontAmis = (base: Base, a: string, b: string) => base.prepare('SELECT 1 AS oui FROM amities WHERE a = ? AND b = ?').bind(a, b).first<{ oui: number }>()
/** Retirer un ami : chacun disparaît chez l'autre, sans message. */
export async function retirer({ base, qui, cible }: Contexte) {
  await base.batch([
    base.prepare('DELETE FROM amities WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)').bind(qui.compte, cible),
    base.prepare('DELETE FROM bravos WHERE (de = ?1 AND pour = ?2) OR (de = ?2 AND pour = ?1)').bind(qui.compte, cible),
  ])
  return {}
}

/** Une fois par séance, et seulement pour la dernière séance montrée par un ami. */
export async function bravo({ base, qui, cible, corps, t }: Contexte) {
  if (!(await sontAmis(base, qui.compte, cible))) throw new Refus(404, 'introuvable')
  const v = await base.prepare('SELECT v.contenu FROM vitrines v JOIN comptes c ON c.id = v.compte WHERE v.compte = ? AND c.masque = 0 AND c.accord >= ?').bind(cible, ACCORD_AMIS).first<{ contenu: string }>()
  const seance = v && (JSON.parse(v.contenu) as { seances: { cle: string }[] }).seances[0]?.cle
  if (!seance || corps.seance !== seance) throw new Refus(404, 'introuvable')
  await base.prepare('INSERT INTO bravos (de, pour, seance, le) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(qui.compte, cible, seance, t).run()
  return {}
}

export const effacerCercle = (base: Base, id: string) => [
  base.prepare('DELETE FROM bravos WHERE de = ?1 OR pour = ?1').bind(id),
  base.prepare('DELETE FROM amities WHERE a = ?1 OR b = ?1').bind(id),
  base.prepare('DELETE FROM vitrines WHERE compte = ?').bind(id),
  base.prepare('DELETE FROM invitations WHERE par = ?').bind(id),
]
/** Chaque nuit : les bravos anciens. */
export const nettoyerCercle = (base: Base, t: number) => expiration(base, 'bravos', t - 2 * BRAVOS_JOURS * 86_400_000)
