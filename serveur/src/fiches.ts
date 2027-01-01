/**
 * Les fiches synchronisées. Le serveur ne décide de rien : il accepte une fiche si l'app connaissait bien la dernière version,
 * sinon il rend la sienne et l'app choisit. Rien n'est donc jamais écrasé sans que quelqu'un l'ait vu.
 * Tout passe en peu de requêtes SQL (json_each), car la formule gratuite les compte.
 */
import { Refus, type Contexte } from './comptes.ts'

/** Taille d'une demande, d'une fiche, et nombre de fiches par demande. */
export const FICHES_CORPS_MAX = 400_000
/** Au-dessus du plus gros programme possible, toutes options et dates comprises (test dans src/synchro/moteur.test.ts). */
const FICHE_MAX = 200_000, LOT_MAX = 100, PAGE = 100
export const VERSIONS_JOURS = 30

const CLE = /^(?:(?:seance|programme|exercice|pesee)\/[^\u0000-\u001f]{1,120}|reglage\/(?:profil|suivi|boutique|buts|sport)|corps\/profil)$/
/** L'âge, la taille et le poids : seulement si la personne l'a voulu. */
const DU_CORPS = "(cle LIKE 'corps/%' OR cle LIKE 'pesee/%')"
const duCorps = (cle: string) => /^(?:corps|pesee)\//.test(cle)

type Recue = { cle: string; base: number; le: number; format: number; contenu: string | null; archiver?: boolean }
type Version = { id: string; cle: string; le: number; format: number; contenu: string }
type Ligne = { cle: string; rev: number; le: number; format: number; contenu: string | null }

const entier = (x: unknown, max = 1e15): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max
const commune = (f: Partial<Recue> | null): boolean => !!f && typeof f === 'object' && typeof f.cle === 'string' && CLE.test(f.cle) && entier(f.le) && entier(f.format, 10_000)
const texte = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= FICHE_MAX

/** Le téléphone dit pour quel compte il croit parler : s'il s'est trompé, rien n'est lu ni écrit. */
function memeCompte({ qui }: Contexte, dit: unknown) {
  if (dit !== qui.compte) throw new Refus(409, 'autre-compte')
}

export async function envoyer(c: Contexte) {
  const { base, t, qui, corps } = c
  memeCompte(c, corps.compte)
  const recues = corps.fiches as Recue[], versions = (corps.versions ?? []) as Version[]
  if (!Array.isArray(recues) || !Array.isArray(versions) || recues.length + versions.length > LOT_MAX) throw new Refus(400, 'invalide')
  if (!recues.every((f) => commune(f) && entier(f.base) && (f.contenu === null || texte(f.contenu))) || new Set(recues.map((f) => f.cle)).size !== recues.length) throw new Refus(400, 'invalide')
  if (!versions.every((v) => commune(v) && texte(v.contenu) && typeof v.id === 'string' && /^[0-9a-f-]{36}$/.test(v.id))) throw new Refus(400, 'invalide')
  const permise = (f: { cle: string }) => !!qui.corps || !duCorps(f.cle)
  const lot = recues.filter(permise)
  const f = JSON.stringify(lot.map((x) => [x.cle, x.base, Math.min(x.le, t), x.format, x.contenu, x.archiver ? 1 : 0]))
  const v = JSON.stringify(versions.filter(permise).map((x) => [x.id, x.cle, Math.min(x.le, t), x.format, x.contenu]))
  const J = (i: number) => `json_extract(j.value, '$[${i}]')`
  // acceptée : l'app connaissait la dernière version, et ne vient pas d'une version plus ancienne des données
  const ACCEPTEE = `COALESCE(f.rev, 0) = ${J(1)} AND COALESCE(f.format, 0) <= ${J(3)}`
  const r = await base.batch<unknown>([
    base.prepare('SELECT rev FROM comptes WHERE id = ?').bind(qui.compte),
    // ce qui a perdu un conflit sur le téléphone
    base.prepare(`INSERT INTO versions (id, compte, cle, le, format, contenu, raison, garde_le)
      SELECT ${J(0)}, ?1, ${J(1)}, ${J(2)}, ${J(3)}, ${J(4)}, 'remplacee', ?3 FROM json_each(?2) j WHERE 1 ON CONFLICT (id) DO NOTHING`).bind(qui.compte, v, t),
    // ce qui va être supprimé, ou remplacé après un conflit
    base.prepare(`INSERT INTO versions (id, compte, cle, le, format, contenu, raison, garde_le)
      SELECT lower(hex(randomblob(16))), ?1, f.cle, f.le, f.format, f.contenu, CASE WHEN ${J(4)} IS NULL THEN 'supprimee' ELSE 'remplacee' END, ?3
      FROM json_each(?2) j JOIN fiches f ON f.compte = ?1 AND f.cle = ${J(0)}
      WHERE ${ACCEPTEE} AND f.contenu IS NOT NULL AND (${J(4)} IS NULL OR ${J(5)} = 1) AND (f.cle LIKE 'seance/%' OR f.cle LIKE 'programme/%')`).bind(qui.compte, f, t),
    base.prepare(`INSERT INTO fiches (compte, cle, rev, le, format, contenu)
      SELECT ?1, ${J(0)}, (SELECT rev FROM comptes WHERE id = ?1) + j.key + 1, ${J(2)}, ${J(3)}, ${J(4)}
      FROM json_each(?2) j LEFT JOIN fiches f ON f.compte = ?1 AND f.cle = ${J(0)} WHERE ${ACCEPTEE}
      ON CONFLICT (compte, cle) DO UPDATE SET rev = excluded.rev, le = excluded.le, format = excluded.format, contenu = excluded.contenu`).bind(qui.compte, f),
    base.prepare('UPDATE comptes SET rev = rev + ?2 WHERE id = ?1').bind(qui.compte, lot.length),
    base.prepare(`SELECT f.cle, f.rev, f.le, f.format, f.contenu FROM json_each(?2) j JOIN fiches f ON f.compte = ?1 AND f.cle = ${J(0)}`).bind(qui.compte, f),
  ])
  const avant = (r[0].results[0] as { rev: number }).rev
  const ici = new Map((r[5].results as Ligne[]).map((x) => [x.cle, x]))
  const acceptees: { cle: string; rev: number }[] = [], conflits: (Ligne | { cle: string; absente: true })[] = []
  lot.forEach((x, i) => {
    const y = ici.get(x.cle)
    if (y?.rev === avant + i + 1) acceptees.push({ cle: x.cle, rev: y.rev })
    else conflits.push(y ?? { cle: x.cle, absente: true })
  })
  // de, a : si le téléphone avait tout lu jusqu'à « de », il est à jour jusqu'à « a »
  return { de: avant, a: avant + lot.length, acceptees, conflits, versions: versions.map((x) => x.id), corps: !!qui.corps }
}

/** Tout ce qui a changé depuis un numéro, dans l'ordre. */
export async function lireFiches(c: Contexte) {
  memeCompte(c, c.question.get('compte'))
  const depuis = Number(c.question.get('depuis') ?? 0)
  if (!entier(depuis)) throw new Refus(400, 'invalide')
  const r = await c.base.batch<unknown>([
    c.base.prepare('SELECT cle, rev, le, format, contenu FROM fiches WHERE compte = ? AND rev > ? ORDER BY rev LIMIT ?').bind(c.qui.compte, depuis, PAGE + 1),
    c.base.prepare('SELECT rev FROM comptes WHERE id = ?').bind(c.qui.compte),
  ])
  const l = r[0].results as Ligne[], fiches = l.slice(0, PAGE), suite = l.length > PAGE
  return { fiches, suite, jusqua: suite ? fiches.at(-1)!.rev : (r[1].results[0] as { rev: number }).rev, corps: !!c.qui.corps }
}

export async function lireVersions(c: Contexte) {
  memeCompte(c, c.question.get('compte'))
  // Plusieurs versions peuvent être conservées à la même milliseconde. Continuer
  // après la paire (date, id) de la dernière ligne, sans décalage par nombre de lignes.
  const date = c.question.get('gardeLe'), apres = c.question.get('apres')
  if (date !== null || apres !== null) {
    if (!date || !apres || !entier(Number(date)) || String(Number(date)) !== date || !/^(?:[0-9a-f]{32}|[0-9a-f-]{36})$/.test(apres)) throw new Refus(400, 'invalide')
  }
  const l = await c.base.prepare(`SELECT id, cle, le, format, contenu, raison, garde_le AS gardeLe FROM versions
    WHERE compte = ?1 AND garde_le > ?2 AND garde_le <= ?3 AND (garde_le < ?3 OR id > ?4)
    ORDER BY garde_le DESC, id ASC LIMIT ?5`)
    .bind(c.qui.compte, c.t - VERSIONS_JOURS * 86_400_000, date === null ? 1e15 : Number(date), apres ?? '', PAGE + 1).all()
  return { versions: l.results.slice(0, PAGE), suite: l.results.length > PAGE }
}

/** Dire oui permet l'envoi. Dire non efface tout de suite ce qui était sur le serveur, sans rien enlever des téléphones. */
export async function changerCorps({ base, qui, corps }: Contexte) {
  if (typeof corps.oui !== 'boolean') throw new Refus(400, 'invalide')
  await base.batch([
    base.prepare('UPDATE comptes SET corps = ? WHERE id = ?').bind(corps.oui ? 1 : 0, qui.compte),
    ...(corps.oui ? [] : [base.prepare(`DELETE FROM fiches WHERE compte = ? AND ${DU_CORPS}`).bind(qui.compte), base.prepare(`DELETE FROM versions WHERE compte = ? AND ${DU_CORPS}`).bind(qui.compte)]),
  ])
  return { corps: corps.oui }
}
