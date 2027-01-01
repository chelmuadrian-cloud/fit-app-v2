import { useCallback, useEffect, useState } from 'react'
import { lirePageAnciennes, type Ancienne, type Connexion, type PageAnciennes } from '../compte/client'
import type { Donnees } from '../donnees/base'
import { dateCourte } from '../donnees/progres'
import type { Programme } from '../donnees/programme'
import { creerSauvegarde, fichierJson } from '../donnees/sauvegarde'
import type { SeanceFaite } from '../donnees/seance'
import { texteMinutes } from '../donnees/sport'
import { retour } from '../navigation'
import { donner } from '../partager'
import { canon, enFiches, genreDe, lireFiche } from '../synchro/fiches'
import { remettre, type Etat } from '../synchro/moteur'
import { effacerTiroir, lireTiroir, lireTiroirs, type Range } from '../synchro/stock'
import { Ecran, Feuille, Ligne, Vide } from './Cadre'
import { Erreur, useDemande } from './FormulaireCompte'

const ICI = 'moi/compte'
export const compter = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

/** null : illisible avec cette version de l'app, on ne la montre pas. */
const lireAncienne = (v: Ancienne, d: Donnees): SeanceFaite | Programme | null => {
  if (!['seance', 'programme'].includes(genreDe(v.cle))) return null
  try {
    return lireFiche(v.cle, JSON.parse(v.contenu), d.perso) as SeanceFaite | Programme | null
  } catch {
    return null
  }
}
/** Ce qui a été supprimé ou remplacé depuis 30 jours. */
export function Recuperer({ c, d, page, dire }: { c: Connexion; d: Donnees; page: string[]; dire: (x: string) => void }) {
  const { occupe, erreur, faire } = useDemande()
  const [archives, setArchives] = useState<PageAnciennes | null>(null)
  const id = c.compte.id
  const charger = useCallback((avant?: PageAnciennes) => faire(async () => {
    const suite = await lirePageAnciennes(id, avant?.versions.at(-1))
    setArchives({ versions: [...(avant?.versions ?? []), ...suite.versions], suite: suite.suite })
  }), [faire, id])
  useEffect(() => { void charger() }, [charger])
  const racine = `${ICI}/recuperer`
  const ici = enFiches(d)
  for (const f of d.historique) ici.set(`seance/${f.id}`, f)
  const lues = (archives?.versions ?? []).flatMap((v) => {
    const x = lireAncienne(v, d)
    const la = ici.get(v.cle)
    // déjà remise : rien à proposer
    return x && canon(x) !== canon(la) ? [{ v, x, la: !!la }] : []
  })
  const un = lues.find((y) => y.v.id === page[0])
  const quand = (x: SeanceFaite | Programme) => ('fin' in x ? dateCourte(x.fin) : 'Programme')
  return (
    <>
      <Ecran titre="Récupérer" retour={ICI} classe="compact">
        <Erreur>{erreur}</Erreur>
        {archives && !archives.suite && !lues.length && <Vide n="refaire">Rien de supprimé ni de remplacé depuis 30 jours.</Vide>}
        {lues.length > 0 && <ul className="liste">{lues.map(({ v, x }) => <Ligne key={v.id} nom={x.nom} valeur={quand(x)} vers={`${racine}/${v.id}`} />)}</ul>}
        {occupe && !un && <p role="status">Chargement des versions…</p>}
        {!occupe && (archives?.suite || (!archives && erreur)) && <button className="secondaire" onClick={() => void charger(archives ?? undefined)}>{erreur ? 'Réessayer' : 'Voir les versions plus anciennes'}</button>}
      </Ecran>
      {un && (
        <Feuille titre={un.x.nom} bouton="Annuler" fermer={racine} pied={<button className="principal" disabled={occupe} onClick={() => void faire(async () => { if (!(await remettre(id, un.v))) throw new Error('illisible') }, () => { dire(`« ${un.x.nom} » est de retour.`); retour(racine) })}>Remettre</button>}>
          <ul className="liste">
            <li><span className="ligne"><span>{'fin' in un.x ? 'Séance du' : 'Programme'}</span><em>{'fin' in un.x ? dateCourte(un.x.fin) : compter(un.x.seances.length, 'séance')}</em></span></li>
            {'fin' in un.x && <li><span className="ligne"><span>{un.x.sport ? 'Durée' : 'Séries'}</span><em>{un.x.sport ? texteMinutes(un.x.sport.minutes) : un.x.exercices.reduce((n, e) => n + e.series.length, 0)}</em></span></li>}
            <li><span className="ligne"><span>{un.v.raison === 'supprimee' ? 'Supprimé le' : 'Remplacé le'}</span><em>{dateCourte(un.v.gardeLe)}</em></span></li>
          </ul>
          {un.la && <p className="petit-texte">Elle prend la place de la version actuelle, gardée 30 jours à son tour.</p>}
          <Erreur>{erreur}</Erreur>
        </Feuille>
      )}
    </>
  )
}

/* ---- Rangé sur ce téléphone ---- */
export function useRanges(etat: Etat, id: string | null) {
  const [vue, setVue] = useState<{ id: string | null; l: Range[] }>()
  const [revision, actualiser] = useState(0)
  const relire = useCallback(() => actualiser((n) => n + 1), [])
  useEffect(() => {
    let actif = true
    lireTiroirs(id).then((l) => { if (actif) setVue({ id, l }) }, () => { if (actif) setVue(undefined) })
    document.addEventListener('visibilitychange', relire)
    return () => { actif = false; document.removeEventListener('visibilitychange', relire) }
  }, [relire, etat, id, revision])
  return { l: vue?.id === id ? vue.l : [], relire }
}
const nomRange = (x: Range) => (x.copie ? 'Copie avant réunion' : x.nom ?? 'Avant ton compte')
export function Ranges({ id, l, relire, page, dire }: { id: string | null; l: Range[]; relire: () => void; page: string[]; dire: (x: string) => void }) {
  const racine = `${ICI}/range`, un = l.find((x) => x.cle === page[0])
  const [sur, setSur] = useState(false)
  const [erreurLocale, setErreurLocale] = useState('')
  const { occupe, erreur, faire } = useDemande()
  const sauver = async (x: Range) => {
    setErreurLocale('')
    const d = await lireTiroir(x.cle, id)
    if (!d) { relire(); return setErreurLocale('Cette archive n’est plus accessible. Vérifie ton compte.') }
    const fichier = await fichierJson(creerSauvegarde(d, new Date(x.le))).catch((e) => {
      setErreurLocale(e instanceof Error ? e.message : 'Impossible de préparer la sauvegarde.')
    })
    if (!fichier) return
    // La préparation d'un gros fichier peut laisser le temps de changer de compte.
    if (!(await lireTiroirs(id)).some((t) => t.cle === x.cle && t.le === x.le)) { relire(); return }
    if (await donner(fichier)) dire('Sauvegarde créée.')
  }
  return (
    <>
      <Ecran titre="Rangé ici" retour={ICI} classe="compact">
        {l.length ? <ul className="liste">{l.map((x) => <Ligne key={x.cle} nom={nomRange(x)} valeur={compter(x.seances, 'séance')} vers={`${racine}/${x.cle}`} />)}</ul> : <Vide n="sac">Rien de rangé.</Vide>}
      </Ecran>
      {un && (
        <Feuille titre={nomRange(un)} bouton="Fermer" fermer={() => { setSur(false); retour(racine) }} pied={sur
          ? <button className="principal rouge" disabled={occupe} onClick={() => void faire(() => effacerTiroir(un.cle, id), () => { setSur(false); relire(); retour(racine) })}>Effacer</button>
          : <button className="principal" disabled={occupe} onClick={() => void faire(() => sauver(un))}>Sauvegarder dans un fichier</button>}>
          <ul className="liste">
            <li><span className="ligne"><span>Rangé le</span><em>{dateCourte(un.le)}</em></span></li>
            <li><span className="ligne"><span>Séances</span><em>{un.seances}</em></span></li>
          </ul>
          {sur ? <p className="attention">Impossible de revenir en arrière.</p> : (
            <>
              <p className="petit-texte">{un.copie ? 'S’efface après 30 jours.' : un.nom ? `${un.nom} les retrouve en se connectant sur ce téléphone.` : 'Le fichier se relit dans Mon profil, « Sauvegarde », « Restaurer ».'}</p>
              <ul className="liste"><Ligne nom="Effacer" ton="danger" onClick={() => setSur(true)} /></ul>
            </>
          )}
          <Erreur>{erreurLocale || erreur}</Erreur>
        </Feuille>
      )}
    </>
  )
}
