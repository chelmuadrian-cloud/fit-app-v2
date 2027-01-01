import { lazy, Suspense, useMemo, useState, type ComponentType } from 'react'

/** Ces modules sont dans le cache de l’app. Une ressource manquante ne doit
 * jamais fermer les autres écrans ni forcer le rechargement d’une séance. */
export function differe<P extends object>(charger: () => Promise<ComponentType<P>>) {
  return function Differe(props: P) {
    const [essai, recommencer] = useState(0)
    const Vue = useMemo(() => lazy(async () => {
      try { return { default: await charger() } }
      catch {
        return { default: () => <div className="corps">
          <p role="alert">Écran indisponible. Vérifie la connexion puis réessaie.</p>
          <button className="secondaire" onClick={() => recommencer(essai + 1)}>Réessayer</button>
        </div> }
      }
    }) as ComponentType<P>, [essai])
    return <Suspense fallback={<p role="status" className="petit-texte">Chargement…</p>}><Vue {...props} /></Suspense>
  }
}
