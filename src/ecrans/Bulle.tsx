import type { Couleur, Tenue } from '../donnees/boutique'

/** Les mêmes teintes que dans la 3D (public/3d/vestiaire.js). */
export const TISSUS: Record<Couleur, string> = { noir: '#171c22', blanc: '#eef2f4', marine: '#17406e', turquoise: '#22b8b0', vert: '#2f9e57', jaune: '#f4c21b', rouge: '#cf3530', violet: '#7a4fd0', or: '#e0a21c' }
/** L'encre lisible sur chaque couleur : au moins 4,5 de contraste. */
const ENCRE: Record<Couleur, string> = { noir: '#fff', blanc: '#0b1f33', marine: '#fff', turquoise: '#0b1f33', vert: '#04140a', jaune: '#0b1f33', rouge: '#fff', violet: '#fff', or: '#0b1f33' }
const TRACES: Record<string, string> = {
  etoile: 'M12 2.5l2.9 6 6.600.9-4.800 4.600 1.200 6.500L12 17.400l-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.9z',
  eclair: 'M13.500 2L5 13.500h5.500L9 22l9.500-12.500H13z',
  coeur: 'M12 20.500S3.500 15.300 3.500 9.200A4.700 4.700 0 0 1 12 6.400a4.700 4.700 0 0 1 8.500 2.800c0 6.100-8.500 11.300-8.500 11.300z',
  montagne: 'M1.500 20L9 6l4.200 7.500L15.500 10l7 10z',
  fusee: 'M12 1.500c4 2.800 5.200 7 4.600 11.500l3 3.500-.8 4-4-2.300h-5.600l-4 2.300-.8-4 3-3.500C6.800 8.500 8 4.300 12 1.500zM12 11.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  couronne: 'M2.500 6.500l5 4.200L12 4l4.500 6.700 5-4.200-2 12h-15z',
  flamme: 'M12.500 1.500c.8 4.200 6 6.300 6 12a6.500 6.500 0 0 1-13 0c0-2.600 1.300-4.300 2.500-5.500.2 1.800.9 2.800 2 3.300-.4-3.900.5-7.300 2.500-9.800z',
}
export const Symbole = ({ n }: { n: string }) => <svg className="symbole" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d={TRACES[n]} /></svg>

/** Le nom au-dessus d'une personne, avec sa couleur, son contour et son symbole. */
export function Bulle({ nom, b, moi }: { nom: string; b: Pick<Tenue['bulle'], 'contour'> & { c: string | null; symbole: string }; moi?: boolean }) {
  // une couleur d'une version plus récente : celle de base
  const c: Couleur = b.c && Object.hasOwn(TISSUS, b.c) ? (b.c as Couleur) : moi ? 'turquoise' : 'blanc'
  return (
    <span className={`bulle ${b.contour ? `contour-${b.contour}` : ''}`} style={{ background: TISSUS[c], color: ENCRE[c], ['--fond-bulle' as string]: TISSUS[c] }}>
      {TRACES[b.symbole] && <Symbole n={b.symbole} />}{nom}
    </span>
  )
}
