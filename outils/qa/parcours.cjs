// Après npm run build, avec Chrome et playwright-core (voir publier.yml).
// Profil Chrome jetable, sans compte. Seul le service worker de dist/ peut servir
// l’application après la coupure. Aucun serveur HTTP, même local, n’est nécessaire.
const assert = require('node:assert/strict')
const { readdirSync, readFileSync, realpathSync, statSync } = require('node:fs')
const { join, sep } = require('node:path')
const { chromium } = require('playwright-core')
const exemple = require('../../src/donnees/anciennes/format-27.json')
const ancienne = require('../../src/donnees/anciennes/format-25.json').historique[0]
const dist = realpathSync(join(__dirname, '../../dist'))
const origine = 'https://fit.test'

async function ouvrir(navigateur, erreurs, largeur = 385) {
  const contexte = await navigateur.newContext({
    viewport: { width: largeur, height: 752 }, isMobile: true, hasTouch: true,
    locale: 'fr-CH', timezoneId: 'Europe/Zurich', reducedMotion: 'reduce',
  })
  contexte.setDefaultTimeout(15_000)
  contexte.on('page', (p) => {
    p.on('pageerror', (e) => erreurs.push(e.message))
    p.on('console', (m) => { if (m.text().startsWith('Politique bloquée ')) erreurs.push(m.text()) })
  })
  await contexte.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.error('Politique bloquée ' + e.effectiveDirective))
  })
  await contexte.route('**/*', async (route) => {
    const requete = route.request(), url = new URL(requete.url())
    if (url.origin !== origine || requete.method() !== 'GET') {
      erreurs.push('Requête non autorisée vers ' + url.origin)
      return route.abort()
    }
    // Interdire aussi toute sortie de dist/ via un lien symbolique.
    const chemin = join(dist, url.pathname === '/' ? 'index.html' : url.pathname)
    if (!chemin.startsWith(dist + sep) || !statSync(chemin, { throwIfNoEntry: false })?.isFile()
      || !realpathSync(chemin).startsWith(dist + sep)) return route.abort()
    return route.fulfill({ path: chemin })
  })
  const page = await contexte.newPage()
  await page.goto(origine)
  const politique = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  assert.match(politique, /script-src 'self' 'sha256-[A-Za-z0-9+/=]+';/)
  assert.equal(await page.locator('meta[name=referrer]').getAttribute('content'), 'no-referrer')
  await page.getByRole('link', { name: 'Commencer', exact: true }).waitFor()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  return page
}

// Les données entrent et sortent par les écrans de l’app. IndexedDB sert uniquement
// à vérifier ce qui est réellement gardé, indépendamment de ce qu’affiche React.
function lire(page, magasin = 'reglages', cle = 'encours') {
  return page.evaluate(([magasin, cle]) => new Promise((ok, non) => {
    const ouverture = indexedDB.open('fit-app-v2')
    ouverture.onerror = () => non(ouverture.error)
    ouverture.onsuccess = () => {
      const base = ouverture.result, t = base.transaction(magasin, 'readonly')
      const demande = t.objectStore(magasin).get(cle)
      t.oncomplete = () => ok(demande.result)
      t.onabort = () => non(t.error)
      base.close()
    }
  }), [magasin, cle])
}

const bouton = (page, name) => page.getByRole('button', { name, exact: true })
const lien = (page, name) => page.getByRole('link', { name, exact: true })
const nombres = (e) => e.lignes[0].faites.map((s) => s.nombre)

// L’affichage est optimiste. Sur un runner chargé, attendre la fin de l’écriture.
async function attendreSeries(page, attendues) {
  const fin = Date.now() + 5000
  for (;;) {
    const e = await lire(page)
    if ((e && nombres(e).length >= attendues.length) || Date.now() >= fin) {
      assert.ok(e, 'Séance en cours introuvable')
      assert.deepEqual(nombres(e), attendues)
      return e
    }
    await page.waitForTimeout(50)
  }
}

async function sauvegardes(page) {
  await lien(page, 'Mon profil').tap()
  await lien(page, 'Sauvegarde').tap()
}

async function restaurer(page, buffer) {
  await sauvegardes(page)
  const [choix] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /^Restaurer/ }).tap()])
  await choix.setFiles({ name: 'fictif.json', mimeType: 'application/json', buffer })
  await page.getByText('Séances à ajouter', { exact: true }).waitFor()
  await bouton(page, 'Restaurer').tap()
  await page.waitForURL('**/#/moi')
}

// Un délai chronométré dépend de la machine. Détecter directement toute image
// intermédiaire où le menu est là mais le contenu de l’onglet a disparu.
async function verifierRetours(page) {
  const tour = async () => {
    for (const nom of ['Programme', 'Progrès', 'Mon profil', 'Ma salle']) {
      await lien(page, nom).tap()
      await page.locator('main h1').filter({ hasText: nom }).waitFor()
    }
  }
  await tour()
  const arreter = await page.evaluateHandle(() => {
    const attentes = new Set()
    const observer = new MutationObserver(() => {
      if (!document.querySelector('main h1')) attentes.add(location.hash)
    })
    observer.observe(document.getElementById('app'), { childList: true, subtree: true })
    return () => { observer.disconnect(); return [...attentes] }
  })
  await tour()
  assert.deepEqual(await arreter.evaluate((fin) => fin()), [], 'Écran de chargement au retour sur un onglet')
  await arreter.dispose()
  console.log('Retour hors ligne sur les quatre onglets sans écran de chargement')
}

async function parcours(navigateur) {
  const erreurs = [], a = await ouvrir(navigateur, erreurs), contexte = a.context()
  await restaurer(a, Buffer.from(JSON.stringify({ ...exemple, historique: [ancienne] })))
  assert.equal((await lire(a, 'seances', ancienne.id)).nom, ancienne.nom)
  console.log('Accueil vierge et restauration du programme avec une séance ancienne')

  await lien(a, 'Programme').tap()
  await a.getByText('Séance 1', { exact: true }).tap()
  await a.getByText('Commencer', { exact: true }).tap()
  await bouton(a, 'Série finie').waitFor()
  const debut = await attendreSeries(a, [])
  const b = await contexte.newPage()
  await b.goto(origine + '/#/seance')
  await bouton(b, 'Série finie').waitFor()

  // Le mode hors ligne seul ne suffit pas avec route.fulfill.
  await contexte.route('**/*', (route) => route.abort('internetdisconnected'))
  await contexte.setOffline(true)
  assert.equal(await a.evaluate(() => navigator.onLine), false)
  await a.bringToFront()
  await bouton(a, 'Série finie').tap()
  await bouton(a, 'Passer le repos').waitFor()
  await attendreSeries(a, [12])
  await bouton(a, 'Passer le repos').tap()
  await bouton(a, 'Série finie').waitFor()
  await a.waitForTimeout(1100) // délai volontaire de protection contre les doubles gestes

  // Simuler une seule écriture refusée, sans remplir le disque du navigateur.
  const avantPanne = await lire(a)
  await a.evaluate(() => {
    const ecrire = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'reglages' && args[1] === 'encours') {
        IDBObjectStore.prototype.put = ecrire
        throw new DOMException('Stockage fictif plein', 'QuotaExceededError')
      }
      return ecrire.apply(this, args)
    }
  })
  await bouton(a, 'Série finie').tap()
  const alerte = a.getByRole('alert').filter({ hasText: 'reste de la place' })
  await alerte.waitFor()
  assert.deepEqual(await lire(a), avantPanne)
  await a.waitForTimeout(1100)
  await bouton(a, 'Série finie').tap()
  await bouton(a, 'Passer le repos').waitFor()
  await alerte.waitFor({ state: 'detached' })
  console.log('Échec de stockage simulé, première série préservée et nouvelle tentative acceptée')
  const deuxSeries = await attendreSeries(a, [12, 10])
  assert.equal(deuxSeries.id, debut.id)

  await b.bringToFront()
  await bouton(b, 'Série finie').tap()
  const actualiser = bouton(b, 'Actualiser et revenir à l’accueil')
  await actualiser.waitFor()
  assert.deepEqual(await lire(b), deuxSeries)
  await actualiser.tap()
  await actualiser.waitFor({ state: 'detached' })
  assert.deepEqual(await lire(b), deuxSeries)
  console.log('Deux onglets hors ligne, refus de l’écriture périmée et conservation de 12 puis 10 répétitions')

  await b.close()
  await a.bringToFront()
  const reponse = await a.reload()
  assert.equal(reponse.fromServiceWorker(), true)
  await bouton(a, 'Passer le repos').waitFor()
  assert.deepEqual(nombres(await lire(a)), [12, 10])
  await bouton(a, 'Pause').tap()
  await bouton(a, 'Terminer').tap()
  await a.waitForURL('**/#/seance/fin/' + debut.id)
  assert.equal((await lire(a)) ?? null, null)
  const fin = await lire(a, 'seances', debut.id)
  assert.deepEqual(fin.exercices[0].series.map((s) => s.nombre), [12, 10])
  console.log('Rechargement par le service worker et fin de séance sans réseau')

  await bouton(a, 'Fermer').tap()
  await verifierRetours(a)
  await sauvegardes(a)
  await lien(a, 'Sauvegarder mes données').tap()
  const [fichier] = await Promise.all([a.waitForEvent('download'), bouton(a, 'Garder la sauvegarde').tap()])
  const buffer = readFileSync(await fichier.path())
  const sauvegarde = JSON.parse(buffer.toString('utf8'))
  assert.deepEqual(sauvegarde.historique.map((s) => s.id).sort(), [ancienne.id, debut.id].sort())
  await contexte.close()

  const autre = await ouvrir(navigateur, erreurs, 320)
  await restaurer(autre, buffer)
  assert.deepEqual(await lire(autre, 'seances', debut.id), fin)
  assert.equal((await lire(autre, 'seances', ancienne.id)).nom, ancienne.nom)
  await autre.context().close()
  assert.deepEqual(erreurs, [])
  console.log('Export hors ligne et restauration complète de la séance sur un second profil vierge')
}

// Les séances fictives de la version d’essai ne doivent jamais arriver dans la vraie app.
function sansExemple() {
  for (const f of readdirSync(join(dist, 'assets')).filter((f) => f.endsWith('.js'))) {
    assert.ok(!/essai6seances|séances test/.test(readFileSync(join(dist, 'assets', f), 'utf8')), 'Exemple de l’essai trouvé dans ' + f)
  }
}

async function verifier() {
  sansExemple()
  const navigateur = await chromium.launch({
    channel: 'chrome', args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-webgl'],
  })
  try { await parcours(navigateur) }
  finally { await navigateur.close() }
}

verifier().catch((erreur) => { console.error(erreur); process.exitCode = 1 })
