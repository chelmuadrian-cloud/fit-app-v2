/** Le numéro TWINT de la personne qui gère l'app. Partagé avec le serveur, qui le relit. Jamais dans le code : elle le saisit dans l'app. */
/** « 079 000 00 00 », « +41 79 123 45 67 » ou « 0041… » deviennent « 0790000000 ». null si ce n'est pas un mobile suisse, le seul que TWINT connaît. */
export function lireNumero(x: unknown): string | null {
  if (typeof x !== 'string' || x.length > 30 || /[^\d\s+().'/-]/.test(x)) return null
  const n = x.replace(/[^\d+]/g, '').replace(/^(?:\+|00)41(?:0)?/, '0')
  return /^07[5-9]\d{7}$/.test(n) ? n : null
}
export const ecrireNumero = (n: string): string => n.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4')
