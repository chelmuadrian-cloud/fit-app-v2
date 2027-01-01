// node outils/qa/capacite.mjs — Node 24.22+, sans dépendance ni réseau.
// Uniquement des bases SQLite en mémoire. Aucune entrée utilisateur ou de production.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { expiration, purger } from '../../serveur/src/entretien.ts'

const serveur = new URL('../../serveur/', import.meta.url)
const lire = (nom) => readFileSync(new URL(nom, serveur), 'utf8')
const fichiers = readdirSync(new URL('migrations/', serveur)).filter((f) => /^000[1-7]_.*\.sql$/.test(f)).sort()
assert.equal(fichiers.length, 7)
const avant = fichiers.map((f) => lire('migrations/' + f)).join('\n')
const migration = lire('migrations/0008_indexes.sql')
const jour = 86_400_000, t = Date.UTC(2027, 0, 1)
const id = (i) => '00000000-0000-4000-8000-' + String(i).padStart(12, '0')

// Entre la migration et le changement de Worker, les copies partagées sont
// indisponibles, mais une séance garde son contenu exact.
function verifierBascule() {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(fichiers.slice(0, 6).map((f) => lire('migrations/' + f)).join('\n'))
    db.prepare("INSERT INTO comptes(id, surnom, cree_le, accord, accord_le, rev) VALUES (?, 'Test', ?, 3, ?, 1)").run(id(1), t, t)
    db.prepare("INSERT INTO fiches VALUES (?, 'seance/1', 1, ?, 27, ?)").run(id(1), t, '{"series":[1,2]}')
    db.prepare("INSERT INTO vitrines VALUES (?, '{}', ?)").run(id(1), t)
    const seances = () => db.prepare('SELECT * FROM fiches').all()
    const origine = seances()
    db.exec(lire('migrations/' + fichiers[6]))
    assert.equal(db.prepare('SELECT masque FROM comptes').get().masque, 1)
    assert.equal(db.prepare('SELECT count(*) AS n FROM vitrines').get().n, 0)
    assert.throws(() => db.prepare("INSERT INTO vitrines (compte, contenu, le) VALUES (?, '{}', ?)").run(id(1), t), /CHECK/)
    db.exec(migration)
    assert.deepEqual(seances(), origine)
    verifier(db)
  } finally { db.close() }
}
verifierBascule()

// Lire les requêtes préparées dans les sources pour détecter aussi leur évolution.
function sql(module, debut) {
  const requetes = [...lire('src/' + module + '.ts').matchAll(/\.prepare\((['"`])([\s\S]*?)\1\)/g)]
    .map((m) => m[2]).filter((s) => s.startsWith(debut))
  assert.equal(requetes.length, 1, 'Revoir la requête du Worker ' + debut)
  return requetes[0]
}
const requetes = {
  invitations: [sql('cercle', 'SELECT id, surnom, expire_le AS expireLe'), 'invitations_auteur_date', ' WHERE ', 'rowid'],
  avis: [sql('avis', 'SELECT a.id, a.genre'), 'avis_recents', ' ORDER BY ', 'a.rowid'],
  nonLus: [sql('avis', 'SELECT COUNT(*) AS n FROM avis WHERE lu = 0'), 'avis_non_lus', ' WHERE ', 'rowid'],
}
const insertionInvitation = sql('cercle', 'INSERT INTO invitations')
const insertionAvis = sql('avis', 'INSERT INTO avis')
const plan = (db, texte, args) => db.prepare('EXPLAIN QUERY PLAN ' + texte).all(...args).map((x) => x.detail)
const arrondir = (ms) => Number(ms.toFixed(4))
function mediane(operation) {
  const durees = []
  for (let i = -2; i < 11; i++) {
    const debut = performance.now()
    operation()
    if (i >= 0) durees.push(performance.now() - debut)
  }
  return arrondir(durees.sort((a, b) => a - b)[5])
}
function transaction(db, operation) {
  db.exec('BEGIN')
  try {
    const resultat = operation()
    db.exec('COMMIT')
    return resultat
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

function remplir(db, n) {
  const compte = db.prepare('INSERT INTO comptes(id, surnom, cree_le, accord, accord_le, rev) VALUES (?, ?, ?, 1, ?, 1)')
  const fiche = db.prepare("INSERT INTO fiches VALUES (?, 'seance/1', 1, ?, 27, ?)")
  const archive = db.prepare("INSERT INTO versions VALUES (?, ?, 'seance/1', ?, 27, ?, 'remplacement', ?)")
  const invitation = db.prepare(insertionInvitation)
  const avis = db.prepare("INSERT INTO avis(id, compte, genre, texte, version, le, recu_le, lu) VALUES (?, ?, 'idee', ?, '1.0.0', ?, ?, ?)")
  transaction(db, () => {
    for (let i = 0; i < n; i++) {
      const c = id(i), nom = 'Sportif ' + i
      compte.run(c, nom, t - 30 * jour, t - 30 * jour)
      fiche.run(c, t, JSON.stringify({ fictif: i, series: [6, 8] }))
      for (let j = 0; j < 2; j++) archive.run(id(2 * i + j), c, t - jour, JSON.stringify({ fictif: i, series: [j] }), t - jour)
      for (let j = 0; j < 3; j++) {
        const cle = id(3 * i + j), fin = t + j * jour
        invitation.run(cle, cle, nom, fin - 14 * jour, fin, c)
      }
      for (let j = 0; j < 5; j++) {
        // Plusieurs comptes ont la même heure de réception, avec un ordre stable par id.
        const le = t - (2 + j) * jour - i % 101
        avis.run(id(5 * i + j), c, 'Avis fictif ' + i, le, le, j === 0 ? 0 : 1)
      }
    }
  })
}

function lectures(db, n, indexe) {
  const resultats = {}, mesures = {}
  const candidats = indexe ? { invitations: 3, avis: 500, nonLus: n } : { invitations: 3 * n, avis: 5 * n, nonLus: 5 * n }
  let visites = 0
  db.function('observer', (_rowid) => { visites++; return 1 })
  for (const [nom, [texte, index, clause, colonne]] of Object.entries(requetes)) {
    const args = nom === 'invitations' ? [id(n / 2), t] : []
    const demande = db.prepare(texte)
    const details = plan(db, texte, args)
    assert.equal(details.some((s) => s.includes(index)), indexe, details.join(', '))
    if (indexe) assert(!details.some((s) => s.includes('TEMP B-TREE')), details.join(', '))
    resultats[nom] = demande.all(...args)
    const ms = mediane(() => demande.all(...args))
    // Sonde distincte du chronométrage, avant le filtre. Elle compte les
    // candidats SQLite, pas la facturation de D1 ni les lectures de la jointure.
    const instrumentee = texte.replace(clause, ' WHERE observer(' + colonne + ')' + (clause === ' WHERE ' ? ' AND ' : clause))
    assert.deepEqual(plan(db, instrumentee, args), details)
    visites = 0
    assert.deepEqual(db.prepare(instrumentee).all(...args), resultats[nom])
    assert.equal(visites, candidats[nom], nom)
    mesures[nom] = { ms, visites, plan: details }
  }
  assert.equal(resultats.invitations.length, 2)
  assert.equal(resultats.avis.length, 500)
  assert.equal(resultats.nonLus[0].n, n)
  return { resultats, mesures }
}

// Même lot de 100 créations, dans une transaction annulée pour chaque passage.
// Mesure les appels SQLite, le comptage de la limite d'avis et l'annulation.
function ecritures(db) {
  const invitation = db.prepare(insertionInvitation), avis = db.prepare(insertionAvis)
  const lignes = Array.from({ length: 100 }, (_, i) => {
    const cle = id(100000 + i), c = id(i)
    return {
      invitation: [cle, cle, 'Invitation', t, t + 14 * jour, c],
      avis: { 1: cle, 2: c, 3: 'idee', 4: 'Essai', 5: '1.0.0', 6: t, 7: t, 8: t - jour, 9: 5 },
    }
  })
  function lot(inserer) {
    return mediane(() => {
      db.exec('BEGIN')
      try {
        let changements = 0
        for (const ligne of lignes) changements += inserer(ligne).changes
        assert.equal(changements, 100)
      } finally { db.exec('ROLLBACK') }
    })
  }
  return { invitations100Ms: lot((x) => invitation.run(...x.invitation)), avis100Ms: lot((x) => avis.run(x.avis)) }
}

// Requêtes compatibles avec 0007, y compris l'ancienne page sans curseur.
function lectureAncienne(db, c) {
  return [
    db.prepare('SELECT id, surnom, rev, masque FROM comptes WHERE id = ?').get(c),
    db.prepare('SELECT cle, rev, le, format, contenu FROM fiches WHERE compte = ? ORDER BY rev').all(c),
    db.prepare('SELECT id, cle, le, format, contenu, raison, garde_le FROM versions WHERE compte = ? ORDER BY garde_le DESC, id LIMIT 100').all(c),
  ]
}
function verifier(db) {
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
}
function plafond(db) {
  const limite = Number(lire('src/cercle.ts').match(/export const LIMITES = .*comptes: (\d+)/)?.[1])
  assert.equal(limite, 400)
  const creer = db.prepare(sql('comptes', 'INSERT INTO comptes (id, surnom, admin'))
  const retirer = db.prepare(sql('comptes', 'DELETE FROM invitations WHERE empreinte = ? AND EXISTS'))
  function inscription(i) {
    const compte = id(200000 + i), invitation = id(i)
    return transaction(db, () => [
      creer.run(compte, null, t, 1, t, invitation, t, limite).changes,
      retirer.run(invitation, compte).changes,
    ])
  }
  // Deux invitations actives. La dernière place consomme la première seulement.
  assert.equal(db.prepare('DELETE FROM comptes WHERE id = ?').run(id(399)).changes, 1)
  assert.deepEqual(inscription(1), [1, 1])
  assert.deepEqual(inscription(2), [0, 0])
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM comptes').get().n, 400)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM invitations WHERE empreinte = ?').get(id(2)).n, 1)
}

function capacite(n) {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(avant)
    remplir(db, n)
    const c = id(n / 2), ancien = lectureAncienne(db, c)
    const copie = db.serialize()
    const reference = lectures(db, n, false)
    const avantIndex = { octets: copie.length, ...reference.mesures, ...ecritures(db) }
    const debut = performance.now()
    transaction(db, () => db.exec(migration))
    const migrationMs = arrondir(performance.now() - debut)
    const apres = lectures(db, n, true)
    assert.deepEqual(apres.resultats, reference.resultats)
    assert.deepEqual(lectureAncienne(db, c), ancien)
    const apresIndex = { octets: db.serialize().length, ...apres.mesures, ...ecritures(db) }
    verifier(db)
    // Simuler une perte dans la base jetable après migration, puis rétablir
    // l'instantané 0007 et rejouer la migration sans toucher à un fichier.
    assert.equal(db.prepare('DELETE FROM fiches WHERE compte = ?').run(c).changes, 1)
    assert.equal(lectureAncienne(db, c)[1].length, 0)
    const restauration = performance.now()
    db.deserialize(copie)
    const restaurationMs = arrondir(performance.now() - restauration)
    verifier(db)
    assert.deepEqual(db.serialize(), copie)
    assert.deepEqual(lectureAncienne(db, c), ancien)
    transaction(db, () => db.exec(migration))
    assert.deepEqual(lectureAncienne(db, c), ancien)
    const versions = sql('fiches', 'SELECT id, cle, le, format, contenu, raison, garde_le AS gardeLe')
    const page = { 1: c, 2: t - 30 * jour, 3: t, 4: '', 5: 101 }
    assert(plan(db, versions, [page]).some((s) => s.includes('versions_page')))
    assert.deepEqual(db.prepare(versions).all(page).map((x) => x.id), ancien[2].map((x) => x.id))
    if (n === 400) plafond(db)
    verifier(db)
    console.log(JSON.stringify({ comptes: n, avantIndex, apresIndex, migrationMs, restaurationMs, restauration: 'ok' }))
  } finally { db.close() }
}

// Cas volontairement extrême pour chaque table, y compris les compteurs quotidiens.
const expirations = {
  essais: ['fin', t, 'INSERT INTO essais SELECT i, 1, date FROM lignes'],
  invitations: ['expire_le', t, "INSERT INTO invitations(id, empreinte, surnom, cree_le, expire_le) SELECT i, i, 'Test', date - 1, date FROM lignes"],
  appareils: ['expire_le', t, "INSERT INTO appareils(id, compte, jeton, jeton_fin, renouvellement, cree_le, renouvele_le, expire_le) SELECT i, 'a', i, date, i, date - 2, date - 1, date FROM lignes"],
  versions: ['garde_le', t - 30 * jour, "INSERT INTO versions SELECT i, 'a', 'seance/1', date, 27, '{}', 'test', date FROM lignes"],
  bravos: ['le', t - 60 * jour, "INSERT INTO bravos SELECT 'a', 'b', i, date FROM lignes"],
  defis: ['fin', t, 'INSERT INTO defis SELECT i, date FROM lignes'],
  bilan_service: ['jour', Math.floor(t / jour) - 30, 'INSERT INTO bilan_service SELECT date, 1, 1 FROM lignes'],
}

async function nettoyage(indexe, bilan = false) {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(avant)
    if (indexe) db.exec(migration)
    db.exec("INSERT INTO comptes(id, surnom, cree_le, accord, accord_le) VALUES ('a', 'A', 1, 1, 1), ('b', 'B', 1, 1, 1)")
    const tables = Object.keys(expirations).filter((x) => bilan || x !== 'bilan_service')
    const plans = {}, limites = [], lots = []
    // Adaptateur minimal, le SQL et la boucle des lots sont ceux d'entretien.ts.
    const base = {
      prepare: (texte) => ({ bind: (limite) => ({ texte, requete: db.prepare(texte), limite }) }),
      batch: (demandes) => transaction(db, () => {
        const resultats = demandes.map(({ requete, limite }) => ({ meta: requete.run(limite) }))
        lots.push(resultats.map((r) => r.meta.changes))
        return resultats
      }),
    }
    for (const table of tables) {
      const [, limite, insertion] = expirations[table]
      // De -6201 à +1 inclus. La valeur à la limite doit être purgée, +1 doit rester.
      db.prepare('WITH RECURSIVE lignes(i,date) AS (VALUES(-6201, ? - 6201) UNION ALL SELECT i+1, date+1 FROM lignes WHERE i < 1) ' + insertion).run(limite)
      const demande = expiration(base, table, limite)
      limites.push(demande)
      const details = plan(db, demande.texte, [limite])
      plans[table] = details.filter((s) => s.includes('INDEX') || s.startsWith('SCAN') || s.includes('TEMP B-TREE') || s.includes('rowid<?'))
      if (table !== 'bilan_service') assert.equal(details.some((s) => s.includes(table + '_fin')), indexe, details.join(', '))
    }
    function restant(n, premier) {
      for (const table of tables) {
        const [colonne, limite] = expirations[table]
        const ligne = db.prepare('SELECT COUNT(*) n, MIN(' + colonne + ') a, MAX(' + colonne + ') b FROM ' + table).get()
        assert.deepEqual([ligne.n, ligne.a, ligne.b], [n, limite + premier, limite + 1], table)
      }
    }
    restant(6203, -6201)
    const debut = performance.now()
    await purger(base, limites)
    const nuit1Ms = arrondir(performance.now() - debut)
    assert.deepEqual(lots, Array.from({ length: 12 }, () => tables.map(() => 500)))
    restant(203, -201)
    const reprise = performance.now()
    await purger(base, limites)
    const nuit2Ms = arrondir(performance.now() - reprise)
    assert.equal(lots.length, 13)
    assert.deepEqual(lots[12], tables.map(() => 202))
    restant(1, 1)
    verifier(db)
    console.log(JSON.stringify({ nettoyage: indexe ? '0008' : '0007', tables: tables.length, nuit1Ms, nuit2Ms, plans, limites: 'ok' }))
  } finally { db.close() }
}

console.log(JSON.stringify({ node: process.version, sqlite: process.versions.sqlite, base: ':memory:', lectures: 'médiane de 11 passages après 2 de chauffe' }))
for (const n of [400, 1000, 10000]) capacite(n)
await nettoyage(false)
await nettoyage(true)
await nettoyage(true, true)
