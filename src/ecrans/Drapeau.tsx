import { CLAIR, DRAPEAU, JAUNE, TURQUOISE } from '../drapeau'

/** Le logo devant le nom de l'app. Décoratif : le nom est écrit à côté. */
export const Drapeau = () => (
  <svg className="drapeau" viewBox="-47 -49 96 103" aria-hidden="true">
    <path d={DRAPEAU.mat} stroke={CLAIR} strokeWidth="4" strokeLinecap="round" />
    <path d={DRAPEAU.cases} fill={CLAIR} />
    <path d={DRAPEAU.bord} fill="none" stroke={CLAIR} strokeWidth="3.5" strokeLinejoin="round" />
    <path d={DRAPEAU.jaune} fill={JAUNE} stroke={TURQUOISE} strokeWidth="3.2" strokeLinejoin="round" />
    <path d={DRAPEAU.petit} fill={TURQUOISE} stroke="#0a1a2b" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)
