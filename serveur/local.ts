/** Pour les tests : le serveur avec une vraie base D1 locale, vide, passée par toutes les migrations. */
import { readdirSync, readFileSync } from 'node:fs'
import { getPlatformProxy } from 'wrangler'
import type { Env } from './src/comptes'

export const ORIGINE = 'https://fit.chelmu.ch'
export const TABLES = ['bilan_service', 'cles', 'defis', 'avis', 'communs', 'bravos', 'amities', 'vitrines', 'versions', 'fiches', 'appareils', 'acces', 'comptes', 'invitations', 'essais']

export async function demarrer(CODE_ADMIN: string): Promise<{ env: Env; fermer: () => Promise<void> }> {
  const p = await getPlatformProxy<Env & Record<string, unknown>>({ configPath: 'serveur/wrangler.jsonc', persist: false })
  const env: Env = { BASE: p.env.BASE, ORIGINES: p.env.ORIGINES, CODE_ADMIN }
  for (const f of readdirSync('serveur/migrations').sort()) {
    const sql = readFileSync(`serveur/migrations/${f}`, 'utf8').replace(/--.*$/gm, '')
    for (const s of sql.split(';')) if (s.trim()) await env.BASE.prepare(s).run()
  }
  return { env, fermer: () => p.dispose() }
}
export const vider = (env: Env) => env.BASE.batch(TABLES.map((t) => env.BASE.prepare(`DELETE FROM ${t}`)))
