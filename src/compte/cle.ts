/**
 * La clé d'accès, côté téléphone : c'est lui qui la garde, et qui reconnaît la personne à son empreinte, à son visage ou à son code.
 * L'app ne voit jamais la clé, seulement sa partie publique et des signatures.
 * À appeler tout de suite après un toucher : un iPhone refuse d'afficher sa fenêtre plus tard.
 */
import { NOM } from '../identite'
import { ajouterCle, connecterCle, Echec, poserDefi, type Raison } from './client'
import { deBase64url, enBase64url } from './codes'

const ATTENTE = 120_000
export const saitFaire = () => typeof PublicKeyCredential === 'function' && !!navigator.credentials

/** Le téléphone ne dit pas si la personne a annulé ou s'il n'a pas de clé. */
const enRaison = (e: unknown): Raison => {
  const nom = e instanceof Error ? e.name : ''
  return nom === 'NotAllowedError' || nom === 'AbortError' ? 'cle-annulee' : nom === 'InvalidStateError' ? 'cle-deja' : 'cle-impossible'
}
const demander = async <T>(faire: () => Promise<Credential | null>): Promise<{ rawId: ArrayBuffer; response: T }> => {
  if (!saitFaire()) throw new Echec('cle-impossible')
  const x = await faire().catch((e) => { throw new Echec(enRaison(e)) })
  if (!x) throw new Echec('cle-annulee')
  return x as PublicKeyCredential & { response: T }
}
const lireOctets = (x: ArrayBuffer) => enBase64url(new Uint8Array(x))
/** L'identifiant du compte, en 16 octets : refaire une clé au même endroit remplace la précédente. */
const personne = (compte: string) => Uint8Array.from(compte.replace(/-/g, '').match(/../g) ?? [], (x) => parseInt(x, 16))

/** Crée la clé sur ce téléphone, puis la donne au compte. deja : les clés que le compte a, pour ne pas en faire deux au même endroit. */
export async function creerCle(compte: { id: string; surnom: string }, deja: string[]): Promise<void> {
  const x = await demander<AuthenticatorAttestationResponse>(() => navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), timeout: ATTENTE, attestation: 'none',
      rp: { id: location.hostname, name: NOM },
      user: { id: personne(compte.id), name: compte.surnom, displayName: compte.surnom },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      excludeCredentials: deja.flatMap((c) => { const id = deBase64url(c); return id ? [{ type: 'public-key' as const, id }] : [] }),
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
    },
  }))
  const publique = x.response.getPublicKey?.()
  if (!publique) throw new Echec('cle-impossible')
  await ajouterCle(compte.id, { cle: lireOctets(x.rawId), publique: lireOctets(publique), algo: x.response.getPublicKeyAlgorithm() })
}

/** Demandée dès que l'écran s'ouvre, pour que la fenêtre du téléphone arrive tout de suite après le toucher. Le serveur la garde dix minutes. */
let question: { defi: string; le: number } | null = null
export async function preparer(): Promise<string> {
  if (!question || Date.now() - question.le > 8 * 60_000) question = { defi: await poserDefi(), le: Date.now() }
  return question.defi
}
/** Retrouve son compte : le téléphone propose la clé, la personne se fait reconnaître. */
export async function entrerAvecCle(): Promise<void> {
  const defi = deBase64url(await preparer())!
  // elle ne sert qu'une fois, quoi qu'il arrive
  question = null
  const x = await demander<AuthenticatorAssertionResponse>(() => navigator.credentials.get({ publicKey: { challenge: defi, timeout: ATTENTE, rpId: location.hostname, userVerification: 'required' } }))
  const r = x.response
  await connecterCle({ cle: lireOctets(x.rawId), client: lireOctets(r.clientDataJSON), donnees: lireOctets(r.authenticatorData), signature: lireOctets(r.signature) })
}
