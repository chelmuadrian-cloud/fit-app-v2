import { readFileSync } from 'node:fs'

/** Les contrôles de contraste et de mouvement lisent tous les domaines, dans l'ordre du navigateur. */
export const cssApp = readFileSync('src/style.css', 'utf8').replace(/@import '\.\/(styles\/[a-z-]+\.css)';/g,
  (_, chemin) => readFileSync('src/' + chemin, 'utf8'))
