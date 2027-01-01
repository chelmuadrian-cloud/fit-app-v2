/**
 * Met le serveur en ligne chez Cloudflare. Lancé par GitHub Actions, avec les secrets du dépôt.
 * La première fois, il crée la base dans l'Union européenne. Ensuite, il applique les nouvelles migrations et publie.
 */
import { verifierBase, verifierRetour } from './garde.mjs'
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

const NOM = 'fit-app-v2', CONFIG = 'serveur/wrangler.publier.jsonc'
const lancer = (args, x = {}) => execFileSync('npx', ['wrangler', ...args], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], ...x })
const montrer = (texte) => { console.log(texte); return texte }
const listeJson = (texte) => JSON.parse(texte.slice(texte.indexOf('[')))

/* la base */
const chercher = () => listeJson(lancer(['d1', 'list', '--json'])).find((x) => x.name === NOM)
let base = chercher()
if (!base) {
  montrer(lancer(['d1', 'create', NOM, '--jurisdiction', 'eu']))
  base = chercher()
}
if (!base) throw new Error('La base n’a pas été créée.')
writeFileSync(CONFIG, readFileSync('serveur/wrangler.jsonc', 'utf8').replace('"a-remplir"', JSON.stringify(base.uuid)))
// la page « Tes données » promet l'Union européenne : on ne publie rien si Cloudflare dit autre chose
const fiche = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${base.uuid}`, {
  headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` }, signal: AbortSignal.timeout(15000),
})
await verifierBase(fiche, base.uuid)
// On ne publie jamais le marqueur dans les journaux du dépôt public.
const controle = new Date().toISOString()
verifierRetour(JSON.parse(lancer(['d1', 'time-travel', 'info', NOM, '--json', '-c', CONFIG])))
console.log(`Juridiction UE et récupération D1 vérifiées. Repère UTC avant migration : ${controle}`)

/* les tables, puis le programme */
montrer(lancer(['d1', 'migrations', 'apply', NOM, '--remote', '-c', CONFIG]))
// Vérifie la présence des nouvelles colonnes sans lire de contenu utilisateur.
lancer(['d1', 'execute', NOM, '--remote', '-c', CONFIG, '--command',
  'SELECT masque, choix_vitrine, revision_vitrine FROM comptes LIMIT 0; SELECT revision FROM vitrines LIMIT 0; SELECT origine_historique, pannes_synchro FROM bilan_service LIMIT 0;'])
const adresse = /https:\/\/[\w.-]+\.workers\.dev/.exec(montrer(lancer(['deploy', '-c', CONFIG])))?.[0]
if (!adresse) throw new Error('Adresse du serveur introuvable.')

/* le code d'administrateur : posé tant que le secret existe dans GitHub, enlevé ensuite */
const code = process.env.CODE_ADMIN?.trim()
const pose = listeJson(lancer(['secret', 'list', '--format', 'json', '-c', CONFIG])).some((x) => x.name === 'CODE_ADMIN')
if (code) lancer(['secret', 'put', 'CODE_ADMIN', '-c', CONFIG], { input: code })
else if (pose) lancer(['secret', 'delete', 'CODE_ADMIN', '-c', CONFIG], { input: 'y\n' })
console.log(`Code d’administrateur : ${code ? 'posé' : 'absent'}`)

/* il répond ? */
for (let i = 0; ; i++) {
  const ok = await fetch(`${adresse}/v1/etat`, { signal: AbortSignal.timeout(5000), redirect: 'error' }).then((r) => r.ok ? r.json() : {}).then((x) => x.ok === true && x.partageVersionne === true, () => false)
  if (ok) break
  if (i >= 20) throw new Error('Le serveur est publié mais ne répond pas.')
  await new Promise((f) => setTimeout(f, 5000))
}
console.log(`En ligne : ${adresse}`)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Serveur en ligne : ${adresse}\n`)
