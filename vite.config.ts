import { createHash } from 'node:crypto'
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { A_LA_DEMANDE, ecrireServiceWorker } from './src/hors-ligne/modele.ts'
import { identite } from './src/identite.ts'

/** ESSAI=1 : la version d'essai du propriétaire, avec son adresse, son nom et son icône. */
const essai = process.env.ESSAI === '1'
const { CHEMIN, NOM } = identite(essai)
const version = JSON.parse(readFileSync('package.json', 'utf8')).version as string

/** Écrit sw.js à la fin de la construction, avec la liste exacte des fichiers à garder hors ligne. */
function horsLigne(): Plugin {
  return {
    name: 'hors-ligne',
    apply: 'build',
    generateBundle(_options, bundle) {
      const empreinte = createHash('sha256')
      const empreinte3d = createHash('sha256')
      const fichiers: string[] = []
      const trois: string[] = []
      const contenus: Record<string, string> = {}
      for (const [nom, f] of Object.entries(bundle)) {
        fichiers.push(nom)
        empreinte.update(nom).update(f.type === 'chunk' ? f.code : f.source)
      }
      for (const e of readdirSync('public', { recursive: true, withFileTypes: true })) {
        if (!e.isFile()) continue
        const chemin = `${e.parentPath}/${e.name}`.replaceAll('\\', '/')
        // L'illustration du premier accueil reste indispensable même sans la salle 3D.
        const est3d = (chemin.startsWith('public/3d/') && chemin !== 'public/3d/lieux/depart.webp') || chemin.startsWith('public/carte/')
        // les coiffures et la carte ne se chargent que quand on s'en sert, puis restent sur le téléphone
        if (!A_LA_DEMANDE.test(chemin)) (est3d ? trois : fichiers).push(chemin.replace(/^public\//, ''))
        const contenu = readFileSync(chemin)
        if (est3d && !A_LA_DEMANDE.test(chemin)) contenus[chemin.slice('public/'.length)] = createHash('sha256').update(contenu).digest('hex')
        const lot = est3d ? empreinte3d : empreinte
        lot.update(chemin).update(contenu)
      }
      // seuls les alphabets latins servent à l'app
      const utiles = fichiers.filter((n) => !/-(cyrillic|greek|vietnamese)/.test(n)).sort()
      const v3d = empreinte3d.digest('hex').slice(0, 10)
      const v = empreinte.update(v3d).digest('hex').slice(0, 10)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: ecrireServiceWorker(CHEMIN, v, utiles, { version: v3d, fichiers: trois.sort(), contenus }) })
    },
  }
}

/** La version d'essai se reconnaît d'un coup d'œil sur l'écran d'accueil. */
function habillerEssai(): Plugin {
  let sortie = ''
  return {
    name: 'essai',
    apply: 'build',
    // Les illustrations et les rendus de secours ne servent qu’à la comparaison en essai.
    // Les émettre avant la génération de la liste des fichiers hors ligne.
    buildStart() {
      for (const nom of readdirSync('essai/personnages').filter((f) => f.endsWith('.webp'))) {
        const fileName = `personnages/${nom}`
        this.emitFile({ type: 'asset', fileName, source: readFileSync('essai/' + fileName) })
      }
    },
    configResolved: (c) => { sortie = c.build.outDir },
    transformIndexHtml: (page) => page.replaceAll(identite(false).NOM, NOM),
    closeBundle() {
      const fichier = `${sortie}/manifest.webmanifest`, m = JSON.parse(readFileSync(fichier, 'utf8'))
      writeFileSync(fichier, JSON.stringify({ ...m, id: CHEMIN, name: NOM, short_name: NOM, start_url: CHEMIN, scope: CHEMIN }, null, 2))
      cpSync('essai/icones', `${sortie}/icones`, { recursive: true })
    },
  }
}

/** Limite les scripts et les connexions dès la lecture du HTML, même hors ligne.
 * Le script d’ouverture est le seul bloc intégré. Les styles React restent dynamiques. */
function protegerPage(): Plugin {
  let serveur = essai ? '' : 'https://fit-app-v2.fit-app-on.workers.dev'
  return {
    name: 'proteger-page',
    apply: 'build',
    configResolved: (c) => { serveur = c.env.VITE_SERVEUR ?? serveur },
    transformIndexHtml: {
      order: 'post',
      handler(page) {
        const blocs = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        if (blocs.length !== 1 || !page.includes('<meta charset="utf-8" />')) throw new Error('Vérifier le script d’ouverture et la politique de contenu.')
        const somme = createHash('sha256').update(blocs[0][1].replace(/\r\n?/g, '\n')).digest('base64')
        const api = serveur ? new URL(serveur) : null
        if (api && api.protocol !== 'https:' && !(api.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(api.hostname))) {
          throw new Error('Le serveur doit utiliser HTTPS hors des tests locaux.')
        }
        const regles = [
          "default-src 'self'", `script-src 'self' 'sha256-${somme}'`, "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:", "connect-src 'self'" + (api ? ' ' + api.origin : ''),
          "worker-src 'self' blob:", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-src 'none'",
        ]
        return page.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${regles.join('; ')}" />`)
      },
    },
  }
}

export default defineConfig({
  base: CHEMIN,
  plugins: [react(), horsLigne(), ...(essai ? [habillerEssai()] : []), protegerPage()],
  define: { __VERSION__: JSON.stringify(version), __ESSAI__: JSON.stringify(essai) },
})
