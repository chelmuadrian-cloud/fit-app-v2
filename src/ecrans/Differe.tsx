import { useEffect, useState, type ComponentType } from 'react'

/** Garder le composant entre deux visites, jamais ses données ni son état.
 * Recréer un React.lazy à chaque visite faisait patienter même avec le module en mémoire. */
export function differe<P extends object>(charger: () => Promise<ComponentType<P>>) {
  let disponible: ComponentType<P> | undefined
  let enCours: Promise<ComponentType<P> | 'erreur'> | undefined

  // Le premier appui et le rendu partagent le même import, même si l’utilisateur
  // change d’onglet entre les deux. Un échec laisse la prochaine tentative libre.
  function preparer() {
    return enCours ??= Promise.resolve().then(charger).then((ecran) => {
      disponible = ecran
      return ecran
    }, () => {
      enCours = undefined
      return 'erreur' as const
    })
  }

  function Differe(props: P) {
    const [Vue, afficher] = useState<ComponentType<P> | 'erreur' | undefined>(() => disponible)
    useEffect(() => {
      if (Vue) return
      let ici = true
      void preparer().then((ecran) => { if (ici) afficher(() => ecran) })
      return () => { ici = false }
    }, [Vue])

    if (Vue === 'erreur') return <div className="corps">
      <p role="alert">Écran indisponible. Vérifie la connexion puis réessaie.</p>
      <button className="secondaire" onClick={() => afficher(undefined)}>Réessayer</button>
    </div>
    if (!Vue) return <p role="status" className="petit-texte">Chargement…</p>
    return <Vue {...props} />
  }
  return Object.assign(Differe, { preparer })
}
