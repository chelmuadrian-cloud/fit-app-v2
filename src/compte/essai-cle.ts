/**
 * Essai de la clé d'accès (visage, empreinte ou code du téléphone), avant de l'utiliser pour les comptes. À retirer après l'essai.
 * Tout se passe entre la page et le téléphone : rien ne part, rien ne s'écrit dans les données de l'app. Un test le vérifie.
 */
export type Essai = { ok: boolean; titre: string; detail: string }
type Quoi = 'creer' | 'reconnaitre'

/** Toujours la même personne fictive : refaire la clé remplace la précédente, au lieu d'en ajouter une. */
const PERSONNE = 'fit-app-essai'
const ATTENTE = 120_000

/** Ce que le téléphone dit de la clé : la personne est-elle vérifiée, la clé est-elle sauvegardée en ligne ? */
export const lireDrapeaux = (donnees: Uint8Array) => {
  const f = donnees[32] ?? 0
  return { verifiee: !!(f & 0x04), sauvegardee: !!(f & 0x10) }
}
/** Le début de l'identifiant de la clé : le même numéro à la création et ensuite, c'est la même clé. */
export const numero = (id: Uint8Array) => [...id.slice(0, 2)].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()

const base64url = (x: Uint8Array) => btoa(String.fromCharCode(...x)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
/** Le téléphone a-t-il répondu à cette demande-ci, pour cette adresse ? */
export function repondBien(client: ArrayBuffer, defi: Uint8Array, quoi: Quoi, origine: string) {
  const x = JSON.parse(new TextDecoder().decode(client)) as { type?: string; challenge?: string; origin?: string }
  return x.type === (quoi === 'creer' ? 'webauthn.create' : 'webauthn.get') && x.challenge === base64url(defi) && x.origin === origine
}

/** Une erreur du téléphone, en mots simples. Il ne dit pas si on a annulé ou s'il n'y a pas de clé. */
export const motErreur = (nom: string, quoi: Quoi) =>
  nom === 'NotAllowedError' ? (quoi === 'creer' ? 'Annulé, ou refusé par le téléphone' : 'Annulé, ou aucune clé trouvée')
    : nom === 'NotSupportedError' ? 'Ce téléphone ne sait pas faire cette clé'
      : nom === 'SecurityError' ? 'Adresse refusée par le téléphone'
        : 'Le téléphone n’a pas répondu comme prévu'

export const saitFaire = () => typeof PublicKeyCredential === 'function' && !!navigator.credentials

export async function essayerCle(quoi: Quoi): Promise<Essai> {
  if (!saitFaire()) return { ok: false, titre: 'Pas de clé d’accès ici', detail: 'Ce navigateur ne les connaît pas' }
  const debut = performance.now()
  const defi = crypto.getRandomValues(new Uint8Array(32))
  try {
    const cle = (await (quoi === 'creer'
      ? navigator.credentials.create({
        publicKey: {
          challenge: defi, timeout: ATTENTE, attestation: 'none',
          rp: { id: location.hostname, name: 'Fit App' },
          user: { id: new TextEncoder().encode(PERSONNE), name: 'Fit App essai', displayName: 'Fit App essai' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
        },
      })
      : navigator.credentials.get({ publicKey: { challenge: defi, timeout: ATTENTE, rpId: location.hostname, userVerification: 'required' } }))) as PublicKeyCredential | null
    if (!cle) return { ok: false, titre: 'Aucune clé', detail: 'Le téléphone n’a rien rendu' }
    const duree = `${((performance.now() - debut) / 1000).toFixed(1).replace('.', ',')} s`
    const r = cle.response as AuthenticatorAttestationResponse & AuthenticatorAssertionResponse
    const d = lireDrapeaux(new Uint8Array(quoi === 'creer' ? r.getAuthenticatorData() : r.authenticatorData))
    const ok = d.verifiee && repondBien(r.clientDataJSON, defi, quoi, location.origin)
    const n = numero(new Uint8Array(cle.rawId))
    return {
      ok,
      titre: !ok ? 'Réponse incomplète' : quoi === 'creer' ? `Clé ${n} créée` : `Reconnu, clé ${n}`,
      detail: [d.verifiee ? 'Personne vérifiée' : 'Personne non vérifiée', d.sauvegardee ? 'clé sauvegardée en ligne' : 'clé sur ce téléphone seulement', duree].join(' · '),
    }
  } catch (e) {
    const nom = e instanceof Error ? e.name : 'Erreur'
    return { ok: false, titre: motErreur(nom, quoi), detail: nom }
  }
}

/** Le résultat à coller ailleurs : ce qui s'est passé, et sur quoi. */
export const enTexte = (essais: Essai[], ou: string, version: string, appareil: string) =>
  [`Essai de la clé · Fit App ${version} · ${ou}`, ...essais.map((x) => `${x.ok ? 'OK' : 'NON'} · ${x.titre} · ${x.detail}`), appareil].join('\n')
