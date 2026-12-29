/**
 * Un appui long ne propose pas de copier, d'ouvrir le lien ou d'enregistrer l'image : c'est une app, pas une page.
 * Deux exceptions : « Tes données », un long texte qu'on peut vouloir garder, et les champs où l'on écrit, pour coller un code.
 * Le texte lui-même ne se sélectionne pas : c'est dans style.css.
 */
export const PERMIS = 'input, textarea, .tes-donnees'
export const estPermis = (cible: EventTarget | null) => !!(cible as Element | null)?.closest?.(PERMIS)

export function bloquerAppuiLong(ou: Document = document) {
  for (const geste of ['contextmenu', 'dragstart']) ou.addEventListener(geste, (e) => { if (!estPermis(e.target)) e.preventDefault() })
}
