/**
 * Les clés d'accès : le téléphone garde la clé et signe, le serveur vérifie avec la partie publique.
 * À la création, on ne vérifie aucune signature : c'est le jeton du compte qui donne le droit d'ajouter une clé, et une clé fausse n'ouvrirait que ce compte-là, à celui qui l'a posée.
 */
import { expiration } from './entretien.ts'
import { deBase64url, enBase64url } from '../../src/compte/codes.ts'
import { DUREES, empreinte, essayer, ouvrir, Refus, type Base, type Contexte } from './comptes.ts'

export const CLES_MAX = 10
/** Au-delà, quelqu'un s'amuse : la clé attend, le code de secours marche toujours. */
export const DEFIS_MAX = 2000
const ES256 = -7, RS256 = -257

const importer = (publique: Uint8Array<ArrayBuffer>, algo: number) =>
  crypto.subtle.importKey('spki', publique, algo === ES256 ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
const octets = (x: unknown, max: number): Uint8Array<ArrayBuffer> => {
  const o = typeof x === 'string' && x.length <= max ? deBase64url(x) : null
  if (!o?.length) throw new Refus(400, 'invalide')
  return o
}

export async function ajouterCle({ base, qui, t, corps }: Contexte) {
  const cle = enBase64url(octets(corps.cle, 1400)), publique = octets(corps.publique, 1200), algo = corps.algo
  if (algo !== ES256 && algo !== RS256) throw new Refus(400, 'invalide')
  await importer(publique, algo).catch(() => { throw new Refus(400, 'invalide') })
  // la même clé envoyée deux fois ne compte qu'une fois ; celle d'un autre compte ne change jamais de compte
  const r = await base.prepare(`INSERT INTO cles (id, compte, cle, publique, algo, cree_le, vue_le) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?6
    WHERE (SELECT COUNT(*) FROM cles WHERE compte = ?2) < ?7 ON CONFLICT (cle) DO NOTHING`).bind(crypto.randomUUID(), qui.compte, cle, enBase64url(publique), algo, t, CLES_MAX).run()
  if (!r.meta.changes && !(await base.prepare('SELECT 1 AS oui FROM cles WHERE cle = ? AND compte = ?').bind(cle, qui.compte).first())) throw new Refus(409, 'trop-de-cles')
  return {}
}

/** Ses clés, et le jour de son code de secours. Le nom public des clés sert à ne pas en créer deux au même endroit. */
export async function lireCles({ base, qui }: Contexte) {
  const [c, s] = await base.batch<unknown>([
    base.prepare('SELECT id, cle, cree_le AS creeLe, vue_le AS vueLe FROM cles WHERE compte = ? ORDER BY cree_le, id').bind(qui.compte),
    base.prepare("SELECT cree_le AS creeLe, note_le AS noteLe FROM acces WHERE compte = ? AND genre = 'secours'").bind(qui.compte),
  ])
  return { cles: c.results, secours: s.results[0] ?? null }
}
export async function enleverCle({ base, qui, cible }: Contexte) {
  await base.prepare('DELETE FROM cles WHERE id = ? AND compte = ?').bind(cible, qui.compte).run()
  const x = await base.prepare('SELECT COUNT(*) AS n FROM cles WHERE compte = ?').bind(qui.compte).first<{ n: number }>()
  return { reste: x!.n }
}
/** La personne a gardé son code : on retient le jour, jamais le code. */
export async function noterSecours({ base, qui, t }: Contexte) {
  await base.prepare("UPDATE acces SET note_le = ? WHERE compte = ? AND genre = 'secours'").bind(t, qui.compte).run()
  return {}
}

/* ---- Entrer avec une clé ---- */
export async function poserDefi({ base, t }: Contexte) {
  const defi = enBase64url(crypto.getRandomValues(new Uint8Array(32)))
  const [, r] = await base.batch([
    base.prepare('DELETE FROM defis WHERE fin <= ?').bind(t),
    base.prepare('INSERT INTO defis (empreinte, fin) SELECT ?, ? WHERE (SELECT COUNT(*) FROM defis) < ?').bind(await empreinte('defi', defi), t + DUREES.defi, DEFIS_MAX),
  ])
  if (!r.meta.changes) throw new Refus(503, 'panne')
  return { defi }
}

/** Une signature ES256 arrive en DER ; le calcul la veut en deux nombres de 32 octets. */
export function enDeuxNombres(der: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null
  const deux = new Uint8Array(64)
  let i = 2
  for (const place of [32, 64]) {
    const n = der[i + 1]
    let x = der.subarray(i + 2, i + 2 + n)
    if (der[i] !== 0x02 || !n || x.length !== n) return null
    while (x.length > 32 && x[0] === 0) x = x.subarray(1)
    if (x.length > 32) return null
    deux.set(x, place - x.length)
    i += 2 + n
  }
  return i === der.length ? deux : null
}
const sha256 = async (x: Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.digest('SHA-256', x))
const pareil = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i])

/** Le téléphone a-t-il signé cette question-ci, pour notre adresse, après avoir reconnu la personne ? */
async function signatureJuste(x: { publique: string; algo: number }, client: Uint8Array<ArrayBuffer>, donnees: Uint8Array<ArrayBuffer>, signature: Uint8Array<ArrayBuffer>, origine: string): Promise<boolean> {
  // 32 octets pour l'adresse, puis un octet : 0x01, quelqu'un est là ; 0x04, le téléphone l'a reconnu
  if (donnees.length < 37 || (donnees[32] & 0x05) !== 0x05 || !pareil(donnees.subarray(0, 32), await sha256(new TextEncoder().encode(new URL(origine).hostname)))) return false
  const signe = x.algo === ES256 ? enDeuxNombres(signature) : signature
  if (!signe) return false
  const h = await sha256(client), message = new Uint8Array(donnees.length + h.length)
  message.set(donnees)
  message.set(h, donnees.length)
  return crypto.subtle.verify(x.algo === ES256 ? { name: 'ECDSA', hash: 'SHA-256' } : 'RSASSA-PKCS1-v1_5', await importer(deBase64url(x.publique)!, x.algo), signe, message)
}
function lireClient(client: Uint8Array): { type?: unknown; challenge?: unknown; origin?: unknown; crossOrigin?: unknown } {
  try {
    const x = JSON.parse(new TextDecoder().decode(client))
    if (x && typeof x === 'object') return x
  } catch { /* refusé juste après */ }
  throw new Refus(400, 'invalide')
}

export async function connexionCle(c: Contexte) {
  const { base, t, env, corps } = c
  const cle = enBase64url(octets(corps.cle, 1400)), client = octets(corps.client, 2000), donnees = octets(corps.donnees, 2000), signature = octets(corps.signature, 1400)
  const x = lireClient(client), origine = x.origin
  if (x.type !== 'webauthn.get' || typeof x.challenge !== 'string' || typeof origine !== 'string' || !env.ORIGINES.split(',').includes(origine) || x.crossOrigin === true) throw new Refus(400, 'invalide')
  const defi = await empreinte('defi', x.challenge)
  return essayer(c, async () => {
    // la question s'efface avant la vérification : elle ne sert qu'une fois, même à deux demandes en même temps
    if (!(await base.prepare('DELETE FROM defis WHERE empreinte = ? AND fin > ? RETURNING fin').bind(defi, t).first())) throw new Refus(403, 'defi-expire')
    const k = await base.prepare('SELECT id, compte, publique, algo FROM cles WHERE cle = ?').bind(cle).first<{ id: string; compte: string; publique: string; algo: number }>()
    if (!k || !(await signatureJuste(k, client, donnees, signature, origine))) throw new Refus(403, 'cle-inconnue')
    await base.prepare('UPDATE cles SET vue_le = ? WHERE id = ?').bind(t, k.id).run()
    return ouvrir(base, k.compte, t)
  })
}

export const mesCles = (base: Base, id: string) => base.prepare('SELECT cree_le AS creeLe, vue_le AS dernierUsage FROM cles WHERE compte = ? ORDER BY cree_le').bind(id)
export const effacerCles = (base: Base, id: string) => base.prepare('DELETE FROM cles WHERE compte = ?').bind(id)
/** Chaque nuit. */
export const nettoyerDefis = (base: Base, t: number) => expiration(base, 'defis', t)
