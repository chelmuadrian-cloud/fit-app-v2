// Analyse locale d’un seul bloc d’en-têtes de réponse HTML, sans requête réseau.
// Ne transmettre que les noms ci-dessous. Ne jamais fournir de cookie ou de jeton.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function ecarts(texte) {
  const valeurs = new Map()
  for (const ligne of texte.split(/\r?\n/)) {
    const i = ligne.indexOf(':')
    if (i < 1) continue
    const nom = ligne.slice(0, i).trim().toLowerCase()
    valeurs.set(nom, valeurs.has(nom) ? '' : ligne.slice(i + 1).trim().toLowerCase())
  }
  const lire = (nom) => valeurs.get(nom) || ''
  const csp = lire('content-security-policy').split(';').map((d) => d.trim().replace(/\s+/g, ' '))
  const permissions = lire('permissions-policy').split(',').map((v) => v.replace(/\s/g, ''))
  const manques = []
  if (!csp.includes("frame-ancestors 'none'") && lire('x-frame-options') !== 'deny') manques.push('Protection contre les cadres')
  if (lire('referrer-policy') !== 'no-referrer') manques.push('Referrer-Policy')
  if (lire('x-content-type-options') !== 'nosniff') manques.push('X-Content-Type-Options')
  if (!/(^|;)\s*max-age\s*=\s*[1-9]\d*\s*(;|$)/.test(lire('strict-transport-security'))) manques.push('Strict-Transport-Security')
  for (const nom of ['camera', 'microphone', 'geolocation']) {
    if (!permissions.includes(nom + '=()')) manques.push('Permissions-Policy ' + nom)
  }
  return manques
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const manques = ecarts(readFileSync(0, 'utf8'))
  if (manques.length) {
    console.error('À vérifier sur la réponse HTML', manques.join(', '))
    process.exitCode = 1
  } else console.log('Contrôles de présence réussis. Confirmer le comportement dans le navigateur.')
}
