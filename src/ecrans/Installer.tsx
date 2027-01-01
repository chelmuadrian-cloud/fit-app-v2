import { ETAPES_INSTALLATION, quelTelephone } from '../telephone'

export const installee = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** Les étapes pour poser l'app sur l'écran d'accueil. */
/** apres : on vient de créer son compte dans Safari ; l'app installée ne le sait pas encore. */
export function Installer({ apres = false, compact = false }: { apres?: boolean; compact?: boolean }) {
  const telephone = quelTelephone(navigator.userAgent, navigator.maxTouchPoints)
  if (compact) return (
    <>
      {telephone === 'iphone' && <p className="attention avertissement-installation">Installe l’app avant de commencer. Les séances de Safari ne suivent pas automatiquement.</p>}
      <details className="installer-guide" onToggle={(e) => { if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: 'nearest' }) }}>
        <summary>Installer l’app · Voir les étapes</summary>
        <ol>{ETAPES_INSTALLATION[telephone].map((e) => <li key={e}>{e}</li>)}</ol>
      </details>
    </>
  )
  return (
    <section className="installer">
      <h2>Installe l’app</h2>
      <ol>{ETAPES_INSTALLATION[telephone].map((e) => <li key={e}>{e}</li>)}</ol>
      {apres ? <p className="attention">Puis ouvre l’app : « J’ai un compte ou un code », « Me connecter ».</p> : telephone === 'iphone' && <p className="attention">Fais-le avant de commencer : l’app installée ne reprend pas ce qui est fait dans Safari.</p>}
    </section>
  )
}
