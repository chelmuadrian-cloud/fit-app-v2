/**
 * Ce qui distingue cette app des autres apps du même domaine. Tout ce qui se garde sur le téléphone part d'ici.
 * Elle vit à côté de fit-app (version 1) : aucune de ces valeurs ne doit être la même.
 *
 * La version d'essai (construite avec ESSAI=1) a sa propre adresse, chez Cloudflare : le téléphone sépare donc tout,
 * et ses données ne peuvent pas toucher celles de la vraie app. Seuls le nom, l'icône et le chemin changent ici.
 */
declare const __ESSAI__: boolean | undefined
export const identite = (essai: boolean) => (essai ? { NOM: 'fit-app essai', CHEMIN: '/' } : { NOM: 'fit-app 2', CHEMIN: '/fit-app-v2/' })
export const ESSAI = typeof __ESSAI__ !== 'undefined' && __ESSAI__
export const { NOM, CHEMIN } = identite(ESSAI)
export const NOM_BASE = 'fit-app-v2'
/** Ne pas commencer par « fit-app- » : fit-app efface à chaque mise à jour les caches qui commencent ainsi. */
export const PREFIXE = 'fitv2-'
/** Écrit dans les sauvegardes. La même pour l'essai : on peut y apporter les siennes par un fichier. */
export const MARQUE = 'fit-app-v2'
