/**
 * Ce qui distingue cette app des autres. Tout ce qui se garde sur le téléphone part d'ici.
 * Depuis la version 2.33.0 elle a sa propre adresse, ADRESSE : le téléphone sépare tout. Avant, elle vivait sous /fit-app-v2/,
 * à côté de fit-app (version 1) : la base, les caches et la marque gardent leurs noms, pour ne jamais se confondre avec elle.
 *
 * La version d'essai (construite avec ESSAI=1) a sa propre adresse, chez Cloudflare : le téléphone sépare donc tout,
 * et ses données ne peuvent pas toucher celles de la vraie app. Seuls le nom, l'icône et le chemin changent ici.
 */
declare const __ESSAI__: boolean | undefined
export const identite = (essai: boolean) => (essai ? { NOM: 'Fit App essai', CHEMIN: '/' } : { NOM: 'Fit App', CHEMIN: '/' })
export const ESSAI = typeof __ESSAI__ !== 'undefined' && __ESSAI__
export const { NOM, CHEMIN } = identite(ESSAI)
/** Écrite dans GitHub (Settings, Pages, Custom domain) et chez Infomaniak (zone DNS). Le serveur des comptes la connaît par ORIGINES. */
export const ADRESSE = 'https://fit.chelmu.ch'
/** Le lien de paiement TWINT Pro du propriétaire, public avec son accord (29 décembre 2026). Il sert seulement à lui donner. Le point final en fait partie. */
export const SOUTIEN = 'https://go.twint.ch/1/e/tw?tw=acq.BhhOLCKgSCKiXLk1III1WIOBII_etA1YeyZQf-ecbZOg8gxwliuTjDuvgxJZnQMl.'
export const NOM_BASE = 'fit-app-v2'
/** Ne pas commencer par « fit-app- » : fit-app efface à chaque mise à jour les caches qui commencent ainsi. */
export const PREFIXE = 'fitv2-'
/** Écrit dans les sauvegardes. La même pour l'essai : on peut y apporter les siennes par un fichier. */
export const MARQUE = 'fit-app-v2'
