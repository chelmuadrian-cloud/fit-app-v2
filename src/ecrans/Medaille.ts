import type { Trophee } from '../donnees/trophees'

/** Clair, milieu, foncé, et la couleur du chiffre. */
const METAUX = {
  bronze: ['#f3c39a', '#c98554', '#8a5230', '#3a1f0e'], argent: ['#f7fbfd', '#bccbd6', '#7f94a3', '#1b2b38'],
  or: ['#fff0a3', '#ffd21f', '#c98f06', '#3d2b00'], diamant: ['#c9fbf5', '#3fd6cd', '#158880', '#04302e'], gris: ['#3b5d78', '#2c4d68', '#223f57', '#7f9bb0'],
}
/** Une forme par famille, dans un carré de 100. */
const FORMES: Record<Trophee['famille'], string> = {
  seances: 'M26 12h48v8h14c0 18-7 28-18 31-4 9-9 13-14 15v9h12c4 0 6 3 6 7v6H26v-6c0-4 2-7 6-7h12v-9c-5-2-10-6-14-15C19 48 12 38 12 20h14zM26 28h-6c1 7 3 11 7 13-1-4-1-8-1-13zM74 28c0 5 0 9-1 13 4-2 6-6 7-13z',
  semaines: 'M50 7l35 11v27c0 23-14 38-35 48C29 83 15 68 15 45V18z',
  fidelite: 'M50 6l12.500 26 28.500 3.800-20.800 19.900 5 28.300L50 70.400 24.800 84l5-28.300L9 35.800 37.500 32z',
  force: 'M50 7l37.200 21.500v43L50 93 12.800 71.500v-43z',
  sport: 'M40 3h20v9h-3.500v5.600A38 38 0 0 1 72.600 24l5.400-5.400 7.400 7.400-5.300 5.300A38 38 0 1 1 43.500 17.600V12H40z',
  but: 'M50 7a43 43 0 1 0 0 86 43 43 0 0 0 0-86z',
}
const DEDANS: Partial<Record<Trophee['famille'], string>> = {
  semaines: 'M50 15l27.500 8.600V45c0 18.500-10.500 30.500-27.500 39.300C33 75.500 22.500 63.500 22.500 45V23.600z',
  force: 'M50 16.500l29 16.800v33.400L50 83.500 21 66.700V33.300z',
  sport: 'M50 25a30 30 0 1 0 0 60 30 30 0 0 0 0-60z',
  but: 'M50 16a34 34 0 1 0 0 68 34 34 0 0 0 0-68z',
}
/** Où écrire le chiffre, en hauteur, et sa taille. */
export const CHIFFRE: Record<Trophee['famille'], [number, number]> = { seances: [34, 23], semaines: [47, 28], fidelite: [51, 25], sport: [55, 25], force: [50, 27], but: [50, 27] }
export const metal = (t: Trophee) => METAUX[t.le ? t.niveau : 'gris']

/** Le dessin sans le chiffre : le même sert à l'écran et dans l'image à partager. */
export function dessinMedaille(t: Trophee): string {
  const [clair, milieu, fonce] = metal(t), id = `m-${t.famille}-${t.le ? t.niveau : 'gris'}`
  const d = FORMES[t.famille], dedans = DEDANS[t.famille]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${clair}"/><stop offset=".45" stop-color="${milieu}"/><stop offset="1" stop-color="${fonce}"/></linearGradient><linearGradient id="${id}i" x1=".7" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${clair}"/><stop offset=".6" stop-color="${milieu}"/><stop offset="1" stop-color="${fonce}"/></linearGradient></defs>`
    + `<path d="${d}" fill="${fonce}" transform="translate(0 2.500)" fill-rule="evenodd"/><path d="${d}" fill="url(#${id})" stroke="${clair}" stroke-width="1.200" stroke-linejoin="round" fill-rule="evenodd"/>`
    + (dedans ? `<path d="${dedans}" fill="url(#${id}i)" stroke="${fonce}" stroke-width="1" stroke-opacity=".6"/>` : '')
    + '</svg>'
}
