import { texteMinutes } from '../donnees/sport'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { entrerAvecCle, preparer, saitFaire } from '../compte/cle'
import {
  annulerInvitation, connecter, exporterCompte, inscrire, lireAmis, lireAnciennes, MESSAGES, oublier, raison, retirerAmi, secoursAmi, useConnexion, useCoupe, type Amis, type Ancienne, type Connexion,
} from '../compte/client'
import { ACCORD_SYNCHRO, ecrireCode, lireCode, LONGUEUR, nettoyer, nouveauCode, SURNOM_MAX, trouverCode, type Genre } from '../compte/codes'
import { adresse, texteInvitation, texteSecours } from '../compte/invitation'
import { oublierAvis } from '../compte/mes-avis'
import type { Donnees } from '../donnees/base'
import { dateCourte } from '../donnees/progres'
import type { Programme } from '../donnees/programme'
import { creerSauvegarde } from '../donnees/sauvegarde'
import type { SeanceFaite } from '../donnees/seance'
import { MARQUE, NOM } from '../identite'
import { remplacerPar, retour } from '../navigation'
import { donner, envoyerTexte } from '../partager'
import { canon, enFiches, genreDe, lireFiche } from '../synchro/fiches'
import { activer, changerCorps, changerSurnom, choisir, maintenant, remettre, supprimerCompte, toutLire, useSynchro, type Etat } from '../synchro/moteur'
import { effacerTiroir, lireTiroir, lireTiroirs, type Range } from '../synchro/stock'
import { Case, Ecran, Feuille, Icone, Ligne, Vide } from './Cadre'
import { ICI_CLES, MesCles } from './Cles'
import { EssaiCle } from './EssaiCle'
import { LesAvis, LigneAvis } from './Retours'

const ICI = 'moi/compte'

/** Une demande au serveur : le bouton attend, l'erreur s'écrit. */
export function useDemande() {
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const faire = useCallback(async (f: () => Promise<unknown>, apres?: () => void) => {
    setErreur('')
    setOccupe(true)
    try {
      await f()
      apres?.()
    } catch (e) {
      setErreur(MESSAGES[raison(e)])
    } finally {
      setOccupe(false)
    }
  }, [])
  return { occupe, erreur, faire }
}
export const Erreur = ({ children }: { children: string }) => <p role="alert" className="erreur">{children}</p>

/** Le compte est facultatif : on y entre par une invitation ou un code de secours. */
export function Compte({ d, page, dire }: { d: Donnees; page: string[]; dire: (texte: string) => void }) {
  const c = useConnexion(), etat = useSynchro(), ranges = useRanges(etat)
  if (c?.compte.admin && page[0] === 'amis') return <EcranAmis page={page.slice(1)} />
  if (c?.compte.admin && page[0] === 'avis') return <LesAvis page={page.slice(1)} dire={dire} />
  if (c && page[0] === 'recuperer') return <Recuperer c={c} d={d} page={page.slice(1)} dire={dire} />
  if (c && page[0] === 'connexion') return <MesCles c={c} page={page.slice(1)} />
  if (page[0] === 'range') return <Ranges l={ranges.l} relire={ranges.relire} page={page.slice(1)} dire={dire} />
  return (
    <>
      <Ecran titre="Compte" retour="moi" classe="compact" pied={!c && saitFaire() && <EntrerAvecCle />}>{c ? <Connecte c={c} etat={etat} ranges={ranges.l.length} /> : <Dehors ranges={ranges.l.length} />}</Ecran>
      {page[0] === 'donnees' && <Feuille titre="Tes données" fermer={ICI}><TesDonnees /></Feuille>}
      {page[0] === 'essai' && <EssaiCle fermer={ICI} />}
      {!c && page[0] === 'invitation' && <Entrer key="i" genre="invitation" titre="Mon invitation" bouton="Créer mon compte" envoyer={async (x, surnom) => { await inscrire(x, surnom); void maintenant() }} />}
      {!c && page[0] === 'secours' && <Entrer key="s" genre="secours" titre="Mon code de secours" bouton="Me connecter" envoyer={async (x) => { await connecter(x); void maintenant() }} />}
      {c && page[0] === 'quitter' && <Quitter c={c} />}
      {c && page[0] === 'supprimer' && <Supprimer c={c} />}
      {c && page[0] === 'activer' && <Activer c={c} />}
      {c && page[0] === 'corps' && <Corps c={c} />}
      {c && page[0] === 'surnom' && <Surnom c={c} />}
      {c && etat.quoi === 'choix' && page[0] === 'choix' && <Choix c={c} ici={etat.ici} />}
    </>
  )
}

/** Le téléphone propose la clé tout de suite : la question du serveur est demandée d'avance. */
function EntrerAvecCle() {
  const { occupe, erreur, faire } = useDemande()
  useEffect(() => { void preparer().catch(() => {}) }, [])
  return <><Erreur>{erreur}</Erreur><button type="button" className="principal" disabled={occupe} onClick={() => void faire(async () => { await entrerAvecCle(); void maintenant() })}>{occupe ? 'Un instant…' : 'Me connecter'}</button></>
}

const Dehors = ({ ranges }: { ranges: number }) => (
  <>
    {useCoupe() ? <p className="attention">Ce téléphone a été déconnecté. Reconnecte-toi pour revenir. Tes séances sont toujours là.</p>
      : <p className="petit-texte">Facultatif : l’app marche pareil sans compte. Tes séances restent sur ce téléphone.</p>}
    {saitFaire() && <p className="petit-texte">Déjà un compte avec une clé ? « Me connecter » : ton empreinte, ton visage ou le code du téléphone.</p>}
    <ul className="liste">
      <Ligne nom="J’ai une invitation" vers={`${ICI}/invitation`} />
      <Ligne nom="J’ai un code de secours" vers={`${ICI}/secours`} />
    </ul>
    <ul className="liste">
      {ranges > 0 && <Ligne nom="Rangé sur ce téléphone" valeur={String(ranges)} vers={`${ICI}/range`} />}
      <Ligne nom="Tes données" vers={`${ICI}/donnees`} />
      <Ligne nom="Essai de la clé" vers={`${ICI}/essai`} />
    </ul>
  </>
)

/** Où en est la synchronisation, en deux mots. */
const motEtat = (e: Etat): string => (e.quoi === 'ajour' ? 'À jour' : e.quoi === 'encours' ? 'En cours…' : e.quoi === 'maj' ? 'App à mettre à jour' : e.quoi === 'accord' ? 'À activer' : e.quoi === 'choix' ? 'À choisir' : e.quoi === 'attente' ? (e.raison === 'reseau' ? 'Sans réseau' : 'En attente') : '')

function Connecte({ c, etat, ranges }: { c: Connexion; etat: Etat; ranges: number }) {
  const { occupe, erreur, faire } = useDemande()
  const exporter = async () => {
    const d = new Date(), n = (x: number) => String(x).padStart(2, '0')
    await donner(new File([JSON.stringify(await toutExporter(c.compte.id), null, 2)], `${MARQUE}-compte-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}.json`, { type: 'application/json' }))
  }
  const arrete = etat.quoi === 'accord' || etat.quoi === 'choix'
  return (
    <>
      {etat.quoi === 'accord' && <><p className="petit-texte">Tes séances sont encore seulement sur ce téléphone.</p><a className="principal" href={`#/${ICI}/activer`}>Synchroniser mes téléphones</a></>}
      {etat.quoi === 'choix' && <><p className="attention">Ce téléphone a déjà des données. Rien ne part avant ta réponse.</p><a className="principal" href={`#/${ICI}/choix`}>Choisir</a></>}
      <ul className="liste">
        <Ligne nom="Surnom" valeur={c.compte.surnom} vers={`${ICI}/surnom`} />
        <Ligne nom="Connexion" valeur={c.aEnvoyer ? 'Code à confirmer' : c.compte.cle ? 'Avec ta clé' : c.aNoter ? 'Code à garder' : 'Avec ton code'} vers={ICI_CLES} />
        {c.compte.admin && <Ligne nom="Comptes" vers={`${ICI}/amis`} />}
        {c.compte.admin && <LigneAvis />}
      </ul>
      <ul className="liste">
        {!arrete && etat.quoi !== 'eteint' && (
          <>
            <Ligne nom="Synchronisation" valeur={motEtat(etat)} onClick={() => void maintenant()} />
            <Ligne nom="Âge, taille et poids" valeur={c.compte.corps ? 'Envoyés' : 'Sur ce téléphone'} vers={`${ICI}/corps`} />
            <Ligne nom="Récupérer" vers={`${ICI}/recuperer`} />
          </>
        )}
        {ranges > 0 && <Ligne nom="Rangé sur ce téléphone" valeur={String(ranges)} vers={`${ICI}/range`} />}
      </ul>
      <ul className="liste">
        <Ligne nom="Tes données" vers={`${ICI}/donnees`} />
        <Ligne nom="Essai de la clé" vers={`${ICI}/essai`} />
        <Ligne nom="Exporter mon compte" onClick={() => { if (!occupe) void faire(exporter) }} />
      </ul>
      <ul className="liste">
        <Ligne nom="Me déconnecter" vers={`${ICI}/quitter`} />
        <Ligne nom="Supprimer mon compte" ton="danger" vers={`${ICI}/supprimer`} />
      </ul>
      <Erreur>{erreur}</Erreur>
    </>
  )
}

async function toutExporter(id: string) {
  const { compte, ...reste } = await exporterCompte() as { compte: { accord: { version: number } } }
  // les fiches ne se lisent qu'une fois la synchronisation activée ; avant, il n'y en a pas
  const { fiches, anciennes } = compte.accord.version >= ACCORD_SYNCHRO ? await toutLire(id) : { fiches: [], anciennes: [] }
  const clair = <T extends { contenu: string | null }>(l: T[]) => l.map((x) => ({ ...x, contenu: x.contenu && JSON.parse(x.contenu) }))
  return { compte, ...reste, fiches: clair(fiches), anciennes: clair(anciennes) }
}

export const ChampSurnom = ({ valeur, changer }: { valeur: string; changer: (x: string) => void }) => (
  <input className="nom" placeholder="Surnom" aria-label="Surnom" value={valeur} maxLength={SURNOM_MAX} autoComplete="off" enterKeyHint="done" onChange={(e) => changer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
)

/* ---- La synchronisation ---- */
/** Un compte d'avant la synchronisation : la personne relit et accepte. */
function Activer({ c }: { c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Synchroniser" bouton="Annuler" fermer={ICI} pied={<button className="principal" disabled={occupe} onClick={() => void faire(() => activer(c.compte.id), () => retour(ICI))}>{occupe ? 'Un instant…' : 'J’accepte, synchroniser'}</button>}>
      <p>Tes séances, programmes, achats et trophées arrivent sur tous tes téléphones.</p>
      <TesDonnees />
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function Surnom({ c }: { c: Connexion }) {
  const [surnom, setSurnom] = useState(c.compte.surnom)
  const { occupe, erreur, faire } = useDemande()
  const x = surnom.trim()
  return (
    <Feuille titre="Surnom" bouton="Annuler" fermer={ICI} pied={<button className="principal" disabled={!x || x === c.compte.surnom || occupe} onClick={() => void faire(() => changerSurnom(c.compte.id, x), () => retour(ICI))}>{occupe ? 'Un instant…' : 'Changer'}</button>}>
      <ChampSurnom valeur={surnom} changer={setSurnom} />
      <p className="petit-texte">Les personnes de ta ville le voient aussi.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function Corps({ c }: { c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  const oui = !!c.compte.corps
  return (
    <Feuille titre="Âge, taille et poids" bouton="Annuler" fermer={ICI} pied={<button className={`principal ${oui ? 'rouge' : ''}`} disabled={occupe} onClick={() => void faire(() => changerCorps(c.compte.id, !oui), () => retour(ICI))}>{occupe ? 'Un instant…' : oui ? 'Ne plus les envoyer' : 'Les envoyer aussi'}</button>}>
      <p>{oui ? 'Ils sont sur le serveur, pour tes autres téléphones.' : 'Ils restent sur ce téléphone.'}</p>
      <p className="petit-texte">{oui ? 'Si tu arrêtes, le serveur les efface aussitôt. Ils restent sur tes téléphones.' : 'Si tu les envoies, ton âge, ta taille, tes pesées et ton objectif de poids iront sur tous tes téléphones. Tu peux arrêter à tout moment.'}</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

const compter = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`
/** Des données ici et un compte déjà rempli : la personne décide, et rien ne se perd dans les deux cas. */
function Choix({ c, ici }: { c: Connexion; ici: Extract<Etat, { quoi: 'choix' }>['ici'] }) {
  const { occupe, erreur, faire } = useDemande()
  const autre = ici.qui?.surnom, poser = (reunir: boolean) => void faire(() => choisir(c.compte, reunir), () => retour(ICI))
  const reunir = { texte: autre ? 'C’est aussi à moi : réunir' : 'Réunir', faire: () => poser(true) }, ranger = { texte: 'Ranger à part', faire: () => poser(false) }
  const [un, deux] = autre ? [ranger, reunir] : [reunir, ranger]
  return (
    <Feuille titre={autre ? `Données de ${autre}` : 'Réunir ?'} bouton="Annuler" fermer={ICI} pied={<button className="principal" disabled={occupe} onClick={un.faire}>{occupe ? 'Un instant…' : un.texte}</button>}>
      <p>{autre ? `Ce téléphone montre les données de « ${autre} »` : 'Ton compte a déjà des données. Ce téléphone aussi'} : {compter(ici.seances, 'séance')}, {compter(ici.programmes, 'programme')}.</p>
      <p className="petit-texte">Réunir : elles rejoignent ton compte, sans doublon.<br />Ranger à part : ton compte arrive seul, et elles restent dans Compte, « Rangé sur ce téléphone ».{autre ? ` ${autre} les retrouve en se connectant ici.` : ''}</p>
      <button type="button" className="secondaire" disabled={occupe} onClick={deux.faire}>{deux.texte}</button>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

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
function Recuperer({ c, d, page, dire }: { c: Connexion; d: Donnees; page: string[]; dire: (x: string) => void }) {
  const { occupe, erreur, faire } = useDemande()
  const [l, setL] = useState<Ancienne[] | null>(null)
  const id = c.compte.id
  const relire = useCallback(() => faire(async () => setL(await lireAnciennes(id))), [faire, id])
  useEffect(() => { void relire() }, [relire])
  const racine = `${ICI}/recuperer`
  const ici = enFiches(d)
  const lues = (l ?? []).flatMap((v) => {
    const x = lireAncienne(v, d)
    const la = genreDe(v.cle) === 'seance' ? d.historique.find((f) => `seance/${f.id}` === v.cle) : ici.get(v.cle)
    // déjà remise : rien à proposer
    return x && canon(x) !== canon(la) ? [{ v, x, la: !!la }] : []
  })
  const un = lues.find((y) => y.v.id === page[0])
  const quand = (x: SeanceFaite | Programme) => ('fin' in x ? dateCourte(x.fin) : 'Programme')
  return (
    <>
      <Ecran titre="Récupérer" retour={ICI} classe="compact">
        <Erreur>{erreur}</Erreur>
        {l && !lues.length && <Vide n="refaire">Rien de supprimé ni de remplacé depuis 30 jours.</Vide>}
        {lues.length > 0 && <ul className="liste">{lues.map(({ v, x }) => <Ligne key={v.id} nom={x.nom} valeur={quand(x)} vers={`${racine}/${v.id}`} />)}</ul>}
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
function useRanges(etat: Etat) {
  const [l, setL] = useState<Range[]>([])
  const relire = useCallback(() => { lireTiroirs().then(setL, () => {}) }, [])
  useEffect(relire, [relire, etat])
  return { l, relire }
}
const nomRange = (x: Range) => (x.copie ? 'Copie avant réunion' : x.nom ?? 'Avant ton compte')
function Ranges({ l, relire, page, dire }: { l: Range[]; relire: () => void; page: string[]; dire: (x: string) => void }) {
  const racine = `${ICI}/range`, un = l.find((x) => x.cle === page[0])
  const [sur, setSur] = useState(false)
  const { occupe, erreur, faire } = useDemande()
  const sauver = async (x: Range) => {
    const d = await lireTiroir(x.cle)
    if (!d) throw new Error('illisible')
    const j = new Date(x.le).toISOString().slice(0, 10)
    const r = await donner(new File([JSON.stringify(creerSauvegarde(d, new Date(x.le)), null, 2)], `${MARQUE}-range-${j}.json`, { type: 'application/json' }))
    if (r) dire('Sauvegarde créée.')
  }
  return (
    <>
      <Ecran titre="Rangé ici" retour={ICI} classe="compact">
        {l.length ? <ul className="liste">{l.map((x) => <Ligne key={x.cle} nom={nomRange(x)} valeur={compter(x.seances, 'séance')} vers={`${racine}/${x.cle}`} />)}</ul> : <Vide n="sac">Rien de rangé.</Vide>}
      </Ecran>
      {un && (
        <Feuille titre={nomRange(un)} bouton="Fermer" fermer={() => { setSur(false); retour(racine) }} pied={sur
          ? <button className="principal rouge" disabled={occupe} onClick={() => void faire(() => effacerTiroir(un.cle), () => { setSur(false); relire(); retour(racine) })}>Effacer</button>
          : <button className="principal" disabled={occupe} onClick={() => void faire(() => sauver(un))}>Sauvegarder dans un fichier</button>}>
          <ul className="liste">
            <li><span className="ligne"><span>Rangé le</span><em>{dateCourte(un.le)}</em></span></li>
            <li><span className="ligne"><span>Séances</span><em>{un.seances}</em></span></li>
          </ul>
          {sur ? <p className="attention">Impossible de revenir en arrière.</p> : (
            <>
              <p className="petit-texte">{un.copie ? 'S’efface après 30 jours.' : un.nom ? `${un.nom} les retrouve en se connectant sur ce téléphone.` : 'Le fichier se relit avec « Restaurer », dans Mon profil.'}</p>
              <ul className="liste"><Ligne nom="Effacer" ton="danger" onClick={() => setSur(true)} /></ul>
            </>
          )}
          <Erreur>{erreur}</Erreur>
        </Feuille>
      )}
    </>
  )
}

/* ---- Les codes ---- */
export function ChampCode({ genre, valeur, changer }: { genre: Genre; valeur: string; changer: (x: string) => void }) {
  // le code de secours est long : deux lignes, coupées à un tiret, pour le voir en entier sur un petit écran
  return (
    <textarea className="nom code" rows={genre === 'secours' ? 2 : 1} aria-label="Code" placeholder={ecrireCode('·'.repeat(LONGUEUR[genre]))} value={valeur} autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="done"
      onChange={(e) => {
        const x = e.target
        // le message d'invitation collé en entier : on n'en garde que le code
        const trouve = trouverCode(x.value, genre)
        if (trouve) return changer(ecrireCode(trouve))
        if (x.value.length > 60) return
        // les tirets s'ajoutent tout seuls, sauf quand on corrige au milieu
        changer(x.selectionStart === x.value.length && x.value.length > valeur.length ? ecrireCode(nettoyer(x.value).slice(0, LONGUEUR[genre])) : x.value.toUpperCase())
      }}
      onKeyDown={(e) => { if (e.key !== 'Enter') return; e.preventDefault(); e.currentTarget.blur() }} />
  )
}
/** Tout le message d'un coup : ce qu'il faut faire, le lien et le code. */
export function Envoyer({ texte }: { texte: string }) {
  const [copie, setCopie] = useState(false)
  return <button className="principal" onClick={() => void envoyerTexte(texte).then((x) => setCopie(x === 'copie'))}><Icone n={copie ? 'fait' : 'partager'} />{copie ? 'Message copié' : 'Partager'}</button>
}

/** Un code en grand, par groupes de quatre. */
export function CodeAffiche({ code }: { code: string }) {
  const [copie, setCopie] = useState(false)
  const texte = ecrireCode(code)
  return (
    <>
      <p className={`code-affiche ${code.length > 16 ? 'long' : ''}`} aria-label={texte}>{texte.split('-').map((x, i) => <span key={i}>{x}</span>)}</p>
      <button type="button" className="secondaire" onClick={() => { navigator.clipboard?.writeText(texte).then(() => setCopie(true), () => {}) }}>{copie ? <><Icone n="fait" />Copié</> : 'Copier'}</button>
    </>
  )
}

function Entrer({ genre, titre, bouton, envoyer }: { genre: Genre; titre: string; bouton: string; envoyer: (code: string, surnom: string) => Promise<void> }) {
  const [texte, setTexte] = useState('')
  const [surnom, setSurnom] = useState('')
  const [accord, setAccord] = useState(false)
  const { occupe, erreur, faire } = useDemande()
  const code = lireCode(texte, genre), pret = !!code && (genre === 'secours' || (accord && !!surnom.trim()))
  return (
    <Feuille titre={titre} bouton="Annuler" fermer={ICI} pied={(
      <button className="principal" disabled={!pret || occupe} onClick={() => void faire(() => envoyer(code!, surnom.trim()), () => (genre === 'invitation' ? remplacerPar(`${ICI_CLES}/${saitFaire() ? 'cle' : 'code'}`) : retour(ICI)))}>{occupe ? 'Un instant…' : bouton}</button>
    )}>
      <ChampCode genre={genre} valeur={texte} changer={setTexte} />
      {genre === 'secours' && <p className="petit-texte">Cherche « {NOM} » dans tes captures d’écran.</p>}
      {genre === 'invitation' && (
        <>
          <ChampSurnom valeur={surnom} changer={setSurnom} />
          <details className="groupe repli"><summary className="ligne"><span className="nom-ligne">Tes données</span><Icone n="bas" /></summary><div><TesDonnees /></div></details>
          <button type="button" role="checkbox" aria-checked={accord} className="ligne accord" onClick={() => setAccord(!accord)}><Case oui={accord} /><span className="nom-ligne">J’ai lu « Tes données » et je suis d’accord</span></button>
        </>
      )}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Sans clé ni code de secours, on ne revient pas : si le code n'est pas gardé, on le montre d'abord. */
function Quitter({ c }: { c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Me déconnecter ?" bouton="Annuler" fermer={ICI} pied={c.aNoter && !c.compte.cle
      ? <button className="principal" onClick={() => remplacerPar(`${ICI_CLES}/code`)}>Garder mon code d’abord</button>
      : <button className="principal rouge" disabled={occupe} onClick={() => void faire(oublier, () => { void maintenant(); retour(ICI) })}>Me déconnecter</button>}>
      <p className="attention">{c.compte.cle ? 'Ta clé ou ton code de secours te fera revenir.' : 'Il te faudra ton code de secours pour revenir.'}</p>
      <p className="petit-texte">Tes séances restent sur ce téléphone.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function Supprimer({ c }: { c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Supprimer mon compte ?" bouton="Annuler" fermer={ICI} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(() => supprimerCompte(c.compte.id).then(() => oublierAvis(c.compte.id)), () => retour(ICI))}>Supprimer</button>}>
      <p className="attention">Ton compte et toutes ses données partent du serveur. Impossible de revenir en arrière.</p>
      <p className="petit-texte">Ce qui est sur tes téléphones y reste.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Ce que la personne accepte. Si ce texte change vraiment, augmenter ACCORD dans codes.ts. */
export function TesDonnees() {
  const p = (titre: string, texte: ReactNode) => <div><h3>{titre}</h3><p>{texte}</p></div>
  return (
    <div className="tes-donnees">
      {p('Ce qui est gardé', 'Tes séances avec tes notes, programmes, exercices créés, réponses du profil, achats et trophées. Ton surnom, que tu peux changer, les personnes de ta ville, tes bravos, les avis que tu envoies, tes dates de création et d’accord, tes téléphones connectés. De tes codes, seulement une empreinte illisible. De ta clé, seulement la partie publique, qui ne permet pas d’entrer, et le jour où elle a servi. Ni e-mail, ni nom.')}
      {p('Ta ville', 'Seulement si vous avez dit oui tous les deux. Les personnes de ta ville voient ton surnom, ton personnage, tes trophées (ceux de force aussi) et tes cinq dernières séances : le jour, les exercices et le nombre de séries, ou le sport et sa durée. Jamais l’endroit, les poids d’une séance, tes notes, tes gênes, ton âge ni ton poids. Tu choisis ce que tu montres. Tu peux te cacher ou retirer quelqu’un à tout moment.')}
      {p('Âge, taille et poids', 'Ils restent sur ton téléphone, sauf si tu choisis de les envoyer. Tes gênes et douleurs, elles, ne partent jamais.')}
      {p('Tes avis', 'Seulement quand tu touches « Envoyer » : ton texte, ton choix, ton surnom, la date et la version de l’app. La personne qui gère l’app les lit. Elle peut en copier le texte, sans ton surnom, dans un outil d’intelligence artificielle pour regrouper les demandes. Ils restent jusqu’à ce qu’elle les supprime, ou que tu supprimes ton compte.')}
      {p('Après un code ou une clé refusés', 'Une empreinte de ton adresse internet, effacée sous deux jours.')}
      {p('Où', 'Chez Cloudflare. La base est dans l’Union européenne ; les demandes passent par leur réseau, qui est mondial.')}
      {p('Pourquoi', 'Retrouver tes séances sur tous tes téléphones, et les personnes que tu connais. Ni publicité, ni statistiques, rien n’est vendu.')}
      {p('Qui peut voir', 'Toi. Les personnes de ta ville, seulement ce qui est écrit plus haut. La personne qui gère l’app : l’app lui montre ton surnom, ton nombre de téléphones et tes avis, mais elle peut techniquement lire toute la base, donc tes séances.')}
      {p('Ce que tu supprimes', 'Une séance ou un programme supprimé ou remplacé reste récupérable 30 jours, puis s’efface. Un bravo s’efface après deux mois.')}
      {p('Partir', 'Dans Compte, tu peux exporter ou supprimer à tout moment. Tout part aussitôt, sauf l’historique technique de la base, gardé 7 jours.')}
    </div>
  )
}

/* ---- Les comptes, pour la personne qui gère l'app ---- */
function EcranAmis({ page }: { page: string[] }) {
  const { erreur, faire } = useDemande()
  const [l, setL] = useState<Amis | null>(null)
  const relire = useCallback(() => faire(async () => setL(await lireAmis())), [faire])
  useEffect(() => { void relire() }, [relire])
  const racine = `${ICI}/amis`
  const compte = l?.comptes.find((x) => x.id === page[0]), invitation = l?.invitations.find((x) => x.id === page[0])
  return (
    <>
      <Ecran titre="Comptes" retour={ICI} classe="compact">
        <Erreur>{erreur}</Erreur>
        {l && !l.comptes.length && !l.invitations.length && <Vide n="partager" action={<a className="secondaire" href="#/salle/amis">Ma ville</a>}>Personne pour l’instant. On invite depuis « Ma ville ».</Vide>}
        {!!l?.comptes.length && <ul className="liste">{l.comptes.map((x) => <Ligne key={x.id} nom={x.surnom} valeur={x.appareils ? `${x.appareils} téléphone${x.appareils > 1 ? 's' : ''}` : 'Déconnecté'} vers={`${racine}/${x.id}`} />)}</ul>}
        {!!l?.invitations.length && <><h2>Invitations en attente</h2><ul className="liste">{l.invitations.map((x) => <Ligne key={x.id} nom={x.surnom} valeur={`Jusqu’au ${dateCourte(x.expireLe)}`} vers={`${racine}/${x.id}`} />)}</ul></>}
      </Ecran>
      {compte && <UnAmi key={compte.id} x={compte} fermer={racine} fini={() => void relire()} />}
      {invitation && <UneInvitation key={invitation.id} x={invitation} fermer={racine} fini={() => void relire()} />}
    </>
  )
}

/** creer : range le code sur le serveur. */
export function Inviter({ fermer, fini, creer, children }: { fermer: string; fini: () => void; creer: (surnom: string, code: string) => Promise<unknown>; children?: ReactNode }) {
  const [surnom, setSurnom] = useState('')
  const [fait, setFait] = useState(false)
  // le même code repart si la réponse s'est perdue
  const code = useRef(nouveauCode('invitation'))
  const { occupe, erreur, faire } = useDemande()
  if (fait) {
    return (
      <Feuille titre={`Pour ${surnom.trim()}`} fermer={fermer} pied={<Envoyer texte={texteInvitation(code.current, adresse())} />}>
        <CodeAffiche code={code.current} />
        <p className="attention">Ce code ne s’affichera plus. Il sert une fois, pendant 14 jours.</p>
        <p className="petit-texte">« Partager » envoie le lien, les étapes et le code, par WhatsApp par exemple.</p>
      </Feuille>
    )
  }
  return (
    <Feuille titre="Inviter une personne" bouton="Annuler" fermer={fermer} pied={<button className="principal" disabled={!surnom.trim() || occupe} onClick={() => void faire(() => creer(surnom.trim(), code.current), () => { setFait(true); fini() })}>{occupe ? 'Un instant…' : 'Créer le code'}</button>}>
      <ChampSurnom valeur={surnom} changer={setSurnom} />
      <p className="petit-texte">Pour la reconnaître. Un prénom ou un surnom suffit.</p>
      {children}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function UnAmi({ x, fermer, fini }: { x: Amis['comptes'][number]; fermer: string; fini: () => void }) {
  const [quoi, setQuoi] = useState<'' | 'code' | 'retirer' | 'fait'>('')
  const code = useRef(nouveauCode('secours'))
  const { occupe, erreur, faire } = useDemande()
  if (quoi === 'fait') {
    return (
      <Feuille titre={`Pour ${x.surnom}`} fermer={fermer} pied={<Envoyer texte={texteSecours(code.current)} />}>
        <CodeAffiche code={code.current} />
        <p className="attention">Ce code ne s’affichera plus. Envoie-le seulement à cette personne.</p>
      </Feuille>
    )
  }
  return (
    <Feuille titre={x.surnom} bouton="Fermer" fermer={fermer} pied={quoi && (quoi === 'code'
      ? <button className="principal" disabled={occupe} onClick={() => void faire(() => secoursAmi(x.id, code.current), () => { setQuoi('fait'); fini() })}>Faire un nouveau code</button>
      : <button className="principal rouge" disabled={occupe} onClick={() => void faire(() => retirerAmi(x.id), () => { fini(); retour(fermer) })}>Retirer</button>)}>
      {quoi === '' && (
        <ul className="liste">
          <Ligne nom="Nouveau code de secours" onClick={() => setQuoi('code')} />
          <Ligne nom="Retirer le compte" ton="danger" onClick={() => setQuoi('retirer')} />
        </ul>
      )}
      {quoi === 'code' && <p className="attention">L’ancien code ne marchera plus, et tous ses téléphones seront déconnectés.</p>}
      {quoi === 'retirer' && <p className="attention">Son compte et ses données partent du serveur. Impossible de revenir en arrière. Ses séances restent sur son téléphone.</p>}
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function UneInvitation({ x, fermer, fini }: { x: Amis['invitations'][number]; fermer: string; fini: () => void }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre={x.surnom} bouton="Fermer" fermer={fermer} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(() => annulerInvitation(x.id), () => { fini(); retour(fermer) })}>Annuler l’invitation</button>}>
      <p>Son code ne marchera plus. Tu pourras en refaire un.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}
