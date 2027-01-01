/** Contrôles avant toute migration distante. Aucune réponse de l'API ne va dans les journaux. */
export async function verifierBase(reponse, uuid) {
  if (!reponse.ok) throw new Error('Vérification de la base indisponible.')
  const x = await reponse.json()
  if (x.success !== true || x.result?.uuid !== uuid || x.result.jurisdiction !== 'eu') {
    throw new Error('Base ou juridiction européenne non confirmée. Publication arrêtée.')
  }
}

export function verifierRetour(info) {
  if (typeof info?.bookmark !== 'string' || !info.bookmark.trim()) {
    throw new Error('Aucun point de récupération D1 confirmé. Publication arrêtée.')
  }
}
