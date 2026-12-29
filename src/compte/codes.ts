/**
 * Les codes qu'on recopie à la main. Partagé entre l'app et le serveur.
 * 32 signes, sans I, L, O ni U : chacun vaut 5 bits. Invitation : 80 bits. Secours : 120 bits. Impossibles à deviner.
 */
const SIGNES = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const LONGUEUR = { invitation: 16, secours: 24 } as const
export type Genre = keyof typeof LONGUEUR

export const nouveauCode = (genre: Genre): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(LONGUEUR[genre])), (x) => SIGNES[x & 31]).join('')

/** ABCD-EFGH-… : plus facile à recopier. */
export const ecrireCode = (code: string): string => code.match(/.{1,4}/g)?.join('-') ?? ''

/** Ce que la personne tape : tirets, espaces et minuscules ne comptent pas, un O est un zéro, un I ou un L est un un. */
export const nettoyer = (texte: string): string =>
  texte.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '')

/** null si ce n'est pas un code de ce genre. */
export function lireCode(texte: unknown, genre: Genre): string | null {
  if (typeof texte !== 'string' || texte.length > 100) return null
  const c = nettoyer(texte)
  return c.length === LONGUEUR[genre] && [...c].every((x) => SIGNES.includes(x)) ? c : null
}

/** Le code dans un message collé en entier. null s'il n'y en a pas un, et un seul, de ce genre. */
export function trouverCode(texte: string, genre: Genre): string | null {
  const l = texte.slice(0, 5000).match(new RegExp(`(?<![0-9A-Za-z-])[0-9A-Za-z]{4}(?:-[0-9A-Za-z]{4}){${LONGUEUR[genre] / 4 - 1}}(?![0-9A-Za-z-])`, 'g')) ?? []
  return l.length === 1 ? lireCode(l[0], genre) : null
}

/* ---- Des octets en texte, pour les clés d'accès ---- */
export const enBase64url = (x: Uint8Array): string => btoa(Array.from(x, (o) => String.fromCharCode(o)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
/** null si ce n'en est pas. */
export function deBase64url(x: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[\w-]*$/.test(x) || x.length % 4 === 1) return null
  return Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}

/** Le texte « Tes données » que la personne a accepté. À augmenter si ce texte change vraiment. */
export const ACCORD = 3
/** À partir de ce texte, la personne accepte que ses séances aillent sur le serveur. */
export const ACCORD_SYNCHRO = 2
/** À partir de ce texte, la personne accepte de se montrer à ses amis. */
export const ACCORD_AMIS = 3
export const SURNOM_MAX = 30
