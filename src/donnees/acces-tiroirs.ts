/** Les archives de compte restent lisibles hors ligne tant que la connexion locale
 * et les données actives appartiennent à la même personne. Après déconnexion,
 * seules les archives locales sans propriétaire sont accessibles. */
export function accesTiroirs(connexion: { compte?: { id?: string } } | undefined, proprietaire: { id?: string } | undefined): string | null | undefined {
  if (!connexion) return null
  const id = connexion.compte?.id
  return id && id === proprietaire?.id ? id : undefined
}

export function tiroirAccessible(x: { qui: { id: string } | null }, acces: string | null | undefined): boolean {
  return acces !== undefined && (x.qui === null ? acces === null : x.qui?.id === acces)
}

/** Les mêmes clés sont utilisées lors du rattachement et de la déconnexion. */
export const prefixeEcartees = (id?: string) => 'seances-ecartees/' + (id ? encodeURIComponent(id) : '') + '/'
