/** Un avis sur l'app. Partagé entre l'app, qui l'écrit, et le serveur, qui le relit champ par champ. Jamais dedans : une donnée d'entraînement. */
export const GENRES_AVIS = { idee: 'Une idée', probleme: 'Un problème', autre: 'Autre' } as const
export type GenreAvis = keyof typeof GENRES_AVIS
export const AVIS_MAX = 1000
/** Par personne et par jour. */
export const AVIS_PAR_JOUR = 5
/** Ce qui part : rien d'autre. id : fabriqué par le téléphone, un avis renvoyé après une coupure ne compte qu'une fois. */
export type Avis = { id: string; genre: GenreAvis; texte: string; version: string; le: number }

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** null : ce n'est pas un avis. Le texte reste tel quel, sauf les signes invisibles et les blancs autour. */
export function lireAvis(x: unknown): Avis | null {
  const a = x as Avis | null
  if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !UUID.test(a.id) || !Object.hasOwn(GENRES_AVIS, a.genre)) return null
  if (typeof a.texte !== 'string' || typeof a.version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(a.version) || !Number.isSafeInteger(a.le) || a.le <= 0) return null
  const texte = a.texte.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()
  return texte && texte.length <= AVIS_MAX ? { id: a.id, genre: a.genre, texte, version: a.version, le: a.le } : null
}

/** Ce que voit la personne qui gère l'app. */
export type AvisRecu = Avis & { surnom: string; lu: boolean; traite: boolean }
/** Les avis à traiter, en un seul texte à coller ailleurs, par genre. Sans surnom. */
export function toutEnTexte(l: AvisRecu[]): string {
  const reste = l.filter((a) => !a.traite), jour = (t: number) => new Date(t).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' })
  const TITRES: Record<GenreAvis, string> = { idee: 'Idées', probleme: 'Problèmes', autre: 'Autres' }
  return [`Avis sur Fit App à traiter : ${reste.length}`, ...(Object.keys(GENRES_AVIS) as GenreAvis[]).flatMap((g) => {
    const ceux = reste.filter((a) => a.genre === g)
    return ceux.length ? [`${TITRES[g]} (${ceux.length})\n${ceux.map((a) => `- ${jour(a.le)}, version ${a.version} : ${a.texte.replace(/\n+/g, '\n  ')}`).join('\n')}`] : []
  })].join('\n\n')
}
