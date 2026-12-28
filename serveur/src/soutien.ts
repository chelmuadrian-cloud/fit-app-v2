/** « Soutenir l'app » : un numéro, écrit par l'administrateur, lu par ceux qui ont un compte. Le serveur ne sait pas qui donne. */
import { lireNumero } from '../../src/compte/soutien.ts'
import { Refus, type Contexte } from './comptes.ts'

export async function lireSoutien({ base }: Contexte) {
  const x = await base.prepare("SELECT valeur FROM communs WHERE cle = 'soutien'").first<{ valeur: string }>()
  return { numero: x?.valeur ?? null }
}
export async function poserSoutien({ base, t, corps }: Contexte) {
  const numero = lireNumero(corps.numero)
  if (!numero) throw new Refus(400, 'invalide')
  await base.prepare("INSERT INTO communs (cle, valeur, le) VALUES ('soutien', ?1, ?2) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur, le = excluded.le").bind(numero, t).run()
  return { numero }
}
export async function enleverSoutien({ base }: Contexte) {
  await base.prepare("DELETE FROM communs WHERE cle = 'soutien'").run()
  return { numero: null }
}
