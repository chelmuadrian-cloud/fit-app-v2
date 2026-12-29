/** Les avis : chacun envoie les siens, seul l'administrateur les lit. */
import { AVIS_PAR_JOUR, lireAvis } from '../../src/compte/avis.ts'
import { Refus, type Base, type Contexte } from './comptes.ts'

const JOUR = 86_400_000
type Ligne = { id: string; genre: string; texte: string; version: string; le: number; surnom: string; lu: number; traite: number }

export async function envoyerAvis({ base, qui, t, corps }: Contexte) {
  // le téléphone dit pour quel compte il croit parler : s'il s'est trompé, rien n'est écrit
  if (corps.compte !== qui.compte) throw new Refus(409, 'autre-compte')
  const a = lireAvis(corps.avis)
  if (!a) throw new Refus(400, 'invalide')
  // une seule demande compte et écrit : dix envois en même temps ne passent pas. Le même avis renvoyé n'en fait qu'un, et ne compte pas deux fois.
  const r = await base.prepare(`INSERT INTO avis (id, compte, genre, texte, version, le, recu_le)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM avis WHERE compte = ?2 AND recu_le > ?8) < ?9 ON CONFLICT (id) DO NOTHING`)
    .bind(a.id, qui.compte, a.genre, a.texte, a.version, Math.min(a.le, t), t, t - JOUR, AVIS_PAR_JOUR).run()
  if (!r.meta.changes && !(await base.prepare('SELECT 1 AS oui FROM avis WHERE id = ? AND compte = ?').bind(a.id, qui.compte).first())) throw new Refus(429, 'trop-d-avis')
  return {}
}

/* ---- L'administrateur seulement ---- */
export async function lireLesAvis({ base }: Contexte) {
  const r = await base.prepare('SELECT a.id, a.genre, a.texte, a.version, a.le, a.lu, a.traite, c.surnom FROM avis a JOIN comptes c ON c.id = a.compte ORDER BY a.recu_le DESC, a.id LIMIT 500').all<Ligne>()
  return { avis: r.results.map((x) => ({ ...x, lu: !!x.lu, traite: !!x.traite })) }
}
export async function compterAvis({ base }: Contexte) {
  return { nouveaux: (await base.prepare('SELECT COUNT(*) AS n FROM avis WHERE lu = 0').first<{ n: number }>())!.n }
}
/** Ceux qu'il a sous les yeux, pas ceux arrivés depuis. */
export async function marquerLus({ base, corps }: Contexte) {
  const ids = Array.isArray(corps.ids) ? corps.ids.filter((x): x is string => typeof x === 'string').slice(0, 500) : []
  await base.prepare('UPDATE avis SET lu = 1 WHERE lu = 0 AND id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).run()
  return {}
}
export async function traiterAvis({ base, cible, corps }: Contexte) {
  if (typeof corps.traite !== 'boolean') throw new Refus(400, 'invalide')
  await base.prepare('UPDATE avis SET traite = ?, lu = 1 WHERE id = ?').bind(corps.traite ? 1 : 0, cible).run()
  return { traite: corps.traite }
}
export async function supprimerAvis({ base, cible }: Contexte) {
  await base.prepare('DELETE FROM avis WHERE id = ?').bind(cible).run()
  return {}
}

export const mesAvis = (base: Base, id: string) => base.prepare('SELECT genre, texte, version, le FROM avis WHERE compte = ? ORDER BY le').bind(id)
export const effacerAvis = (base: Base, id: string) => base.prepare('DELETE FROM avis WHERE compte = ?').bind(id)
