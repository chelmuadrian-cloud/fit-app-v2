import type { Base } from './comptes.ts'

const JOUR = 86_400_000
const LOT = 500

/** Seulement les colonnes et tables de cette liste, jamais un paramètre client. */
const dates = { essais: 'fin', invitations: 'expire_le', appareils: 'expire_le', versions: 'garde_le', bravos: 'le', defis: 'fin', bilan_service: 'jour' } as const

export function expiration(base: Base, table: keyof typeof dates, limite: number) {
  const date = dates[table]
  return base.prepare(`DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE ${date} <= ? ORDER BY ${date} LIMIT ${LOT})`).bind(limite)
}

/** Au plus 12 lots par table et par nuit. Une nouvelle exécution poursuit le travail. */
export async function purger(base: Base, demandes: ReturnType<typeof expiration>[]) {
  for (let i = 0; i < 12 && demandes.length; i++) {
    const r = await base.batch(demandes)
    demandes = demandes.filter((_, j) => r[j].meta.changes === LOT)
  }
}

/** Une requête à l'ancienne adresse n'équivaut pas à une installation unique.
 * Seuls ces deux compteurs sont conservés. Une panne totale de D1 reste invisible ici. */
export async function compterService(base: Base, t: number, ancienne: boolean, panne: boolean) {
  if (!ancienne && !panne) return
  await base.prepare(`INSERT INTO bilan_service (jour, origine_historique, pannes_synchro) VALUES (?, ?, ?)
    ON CONFLICT(jour) DO UPDATE SET origine_historique = origine_historique + excluded.origine_historique,
    pannes_synchro = pannes_synchro + excluded.pannes_synchro`).bind(Math.floor(t / JOUR), Number(ancienne), Number(panne)).run()
}
