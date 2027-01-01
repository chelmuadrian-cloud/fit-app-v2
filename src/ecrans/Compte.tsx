import { ChampCode, Erreur, useDemande } from './FormulaireCompte'
import { useEffect, useState, type ReactNode } from 'react'
import { entrerAvecCle, preparer, saitFaire } from '../compte/cle'
import { connecter, Echec, exporterCompte, lireConnexion, oublier, useConnexion, useCoupe, type Connexion } from '../compte/client'
import { ACCORD_SYNCHRO, lireCode, SURNOM_MAX } from '../compte/codes'
import { oublierAvis } from '../compte/mes-avis'
import type { Donnees } from '../donnees/base'
import { MARQUE, NOM } from '../identite'
import { provenance, remplacerPar, retour } from '../navigation'
import { donner } from '../partager'
import { activer, changerCorps, changerSurnom, choisir, maintenant, supprimerCompte, toutLire, useSynchro, type Etat } from '../synchro/moteur'
import { EcranAmis } from './AdminComptes'
import { compter, Ranges, Recuperer, useRanges } from './Archives'
import { Case, Ecran, Feuille, Icone, Ligne } from './Cadre'
import { ICI_CLES, MesCles } from './Cles'
import { EssaiCle } from './EssaiCle'
import { LienRecu } from './Inviter'
import { LesAvis, LigneAvis } from './Retours'

export { nomInvitation } from './AdminComptes'

const ICI = 'moi/compte'

/** Le compte est facultatif : on y entre par une invitation ou un code de secours. */
export function Compte({ d, page, dire }: { d: Donnees; page: string[]; dire: (texte: string) => void }) {
  const c = useConnexion(), etat = useSynchro(), id = c?.compte.id ?? null, ranges = useRanges(etat, id)
  if (c?.compte.admin && page[0] === 'amis') return <EcranAmis key={c.compte.id} page={page.slice(1)} />
  if (c?.compte.admin && page[0] === 'avis') return <LesAvis page={page.slice(1)} dire={dire} />
  if (c && page[0] === 'recuperer') return <Recuperer key={c.compte.id} c={c} d={d} page={page.slice(1)} dire={dire} />
  if (c && page[0] === 'connexion') return <MesCles c={c} page={page.slice(1)} />
  if (page[0] === 'range') return <Ranges key={`${id}/${page[1]}`} id={id} l={ranges.l} relire={ranges.relire} page={page.slice(1)} dire={dire} />
  return (
    <>
      <Ecran titre="Compte" retour={d.profil ? 'moi' : 'salle'} classe="compact" pied={!c && saitFaire() && <EntrerAvecCle />}>{c ? <Connecte c={c} etat={etat} ranges={ranges.l.length} /> : <Dehors ranges={ranges.l.length} suppression={page[0] === 'supprimer'} />}</Ecran>
      {page[0] === 'donnees' && <Feuille titre="Tes données" fermer={ICI}><TesDonnees /></Feuille>}
      {page[0] === 'essai' && <EssaiCle fermer={ICI} />}
      {!c && page[0] === 'invitation' && <LienRecu fermer={provenance() === 'salle/amis/retrouver' ? 'salle/amis/retrouver' : ICI} />}
      {!c && page[0] === 'secours' && <Secours />}
      {c && page[0] === 'quitter' && <Quitter c={c} />}
      {c && page[0] === 'supprimer' && <Supprimer c={c} dire={dire} />}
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
  return <><Erreur>{erreur}</Erreur><button type="button" className="principal" disabled={occupe} onClick={() => void faire(async () => { await entrerAvecCle(); void maintenant() })}>{occupe ? 'Un instant…' : 'Me connecter avec ma clé'}</button></>
}

const Dehors = ({ ranges, suppression }: { ranges: number; suppression: boolean }) => (
  <>
    {useCoupe() ? <p role="alert" className="attention">{suppression ? 'Suppression non confirmée. Ta connexion a expiré ou a été révoquée. Reconnecte-toi pour vérifier ton compte.' : 'Ce téléphone a été déconnecté. Reconnecte-toi pour revenir. Tes séances sont toujours là.'}</p>
      : <p className="petit-texte">Facultatif : l’app marche pareil sans compte. Tes séances restent sur ce téléphone.</p>}
    <ul className="liste">
      <Ligne nom="Rejoindre" valeur="Invitation" vers={`${ICI}/invitation`} />
      <Ligne nom="Me connecter" valeur="Code de secours" vers={`${ICI}/secours`} />
      <Ligne nom="Récupérer" valeur="Fichier JSON" vers="moi/sauvegarde" />
      {ranges > 0 && <Ligne nom="Rangé ici" valeur={String(ranges)} vers={`${ICI}/range`} />}
    </ul>
    {saitFaire() && <p className="petit-texte">Ta clé utilise le déverrouillage du téléphone. Si elle ne fonctionne pas, utilise ton code de secours.</p>}
    <ul className="liste">
      <Ligne nom="Tes données" vers={`${ICI}/donnees`} />
      {saitFaire() && <Ligne nom="Tester une clé" vers={`${ICI}/essai`} />}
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
        {ranges > 0 && <Ligne nom="Rangé ici" valeur={String(ranges)} vers={`${ICI}/range`} />}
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
  const { compte, ...reste } = await exporterCompte(id) as { compte: { id: string; accord: { version: number } } }
  if (compte.id !== id) throw new Echec('autre-compte')
  // les fiches ne se lisent qu'une fois la synchronisation activée ; avant, il n'y en a pas
  const { fiches, anciennes } = compte.accord.version >= ACCORD_SYNCHRO ? await toutLire(id) : { fiches: [], anciennes: [] }
  if ((await lireConnexion())?.compte.id !== id) throw new Echec('autre-compte')
  const clair = <T extends { contenu: string | null }>(l: T[]) => l.map((x) => ({ ...x, contenu: x.contenu && JSON.parse(x.contenu) }))
  return { compte, ...reste, fiches: clair(fiches), anciennes: clair(anciennes) }
}

export const ChampSurnom = ({ valeur, changer, nom = 'Surnom' }: { valeur: string; changer: (x: string) => void; nom?: string }) => (
  <input className="nom" placeholder={nom} aria-label={nom} value={valeur} maxLength={SURNOM_MAX} autoComplete="off" enterKeyHint="done" onChange={(e) => changer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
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
      <p>{oui ? 'Ces données sont liées à ton compte. Tu peux les retrouver en te connectant sur un autre appareil.' : 'Ils restent sur ce téléphone.'}</p>
      <p className="petit-texte">{oui ? 'Si tu arrêtes, le serveur les efface aussitôt. Ils restent sur tes téléphones.' : 'Si tu actives cette option, ton âge, ta taille, tes pesées et ton objectif de poids seront liés à ton compte. Tu les retrouveras si tu changes d’appareil et te reconnectes. Tu peux arrêter à tout moment.'}</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Des données ici et un compte déjà rempli : la personne décide, et rien ne se perd dans les deux cas. */
function Choix({ c, ici }: { c: Connexion; ici: Extract<Etat, { quoi: 'choix' }>['ici'] }) {
  const { occupe, erreur, faire } = useDemande()
  const autre = ici.qui?.surnom, poser = (reunir: boolean) => void faire(() => choisir(c.compte, reunir), () => retour(ICI))
  const reunir = { texte: autre ? 'C’est aussi à moi : réunir' : 'Réunir', faire: () => poser(true) }, ranger = { texte: 'Ranger à part', faire: () => poser(false) }
  const [un, deux] = autre ? [ranger, reunir] : [reunir, ranger]
  return (
    <Feuille titre={autre ? `Données de ${autre}` : 'Réunir ?'} bouton="Annuler" fermer={ICI} pied={<button className="principal" disabled={occupe} onClick={un.faire}>{occupe ? 'Un instant…' : un.texte}</button>}>
      <p>{autre ? `Ce téléphone montre les données de « ${autre} »` : 'Ton compte a déjà des données. Ce téléphone aussi'} : {compter(ici.seances, 'séance')}, {compter(ici.programmes, 'programme')}.</p>
      <p className="petit-texte">Réunis uniquement tes propres données.<br />Si tu les ranges à part, ton compte arrive seul. {autre ? `${autre} les retrouve en se connectant ici.` : 'Retrouve-les avec ce compte dans « Rangé ici ».'}</p>
      <button type="button" className="secondaire" disabled={occupe} onClick={deux.faire}>{deux.texte}</button>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function Secours() {
  const [texte, setTexte] = useState(''), code = lireCode(texte, 'secours')
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Mon code de secours" bouton="Annuler" fermer={ICI} pied={<button className="principal" disabled={!code || occupe} onClick={() => void faire(async () => { await connecter(code!); void maintenant() }, () => retour(ICI))}>{occupe ? 'Un instant…' : 'Me connecter'}</button>}>
      <ChampCode genre="secours" valeur={texte} changer={setTexte} />
      <p className="petit-texte">Cherche « {NOM} » dans tes captures d’écran.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Le texte à portée, puis la case. */
export const Accord = ({ oui, changer }: { oui: boolean; changer: (x: boolean) => void }) => (
  <>
    <details className="groupe repli"><summary className="ligne"><span className="nom-ligne">Tes données</span><Icone n="bas" /></summary><div><TesDonnees /></div></details>
    <button type="button" role="checkbox" aria-checked={oui} className="ligne accord" onClick={() => changer(!oui)}><Case oui={oui} /><span className="nom-ligne">J’ai lu « Tes données » et je suis d’accord</span></button>
  </>
)

/** Sans clé ni code de secours, on ne revient pas : si le code n'est pas gardé, on le montre d'abord. */
function Quitter({ c }: { c: Connexion }) {
  const { occupe, erreur, faire } = useDemande()
  return (
    <Feuille titre="Me déconnecter ?" bouton="Annuler" fermer={ICI} pied={c.aNoter && !c.compte.cle
      ? <button className="principal" onClick={() => remplacerPar(`${ICI_CLES}/code`)}>Garder mon code d’abord</button>
      : <button className="principal rouge" disabled={occupe} onClick={() => void faire(oublier, () => { void maintenant(); retour(ICI) })}>Me déconnecter</button>}>
      <p className="attention">{c.compte.cle ? 'Ta clé ou ton code de secours te fera revenir.' : 'Il te faudra ton code de secours pour revenir.'}</p>
      <p className="petit-texte">Tes séances et ton profil restent visibles sur ce téléphone après déconnexion. Les archives de ton compte dans « Rangé ici » demandent de te reconnecter.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

function Supprimer({ c, dire }: { c: Connexion; dire: (texte: string) => void }) {
  const { occupe, erreur, faire } = useDemande()
  const [id] = useState(c.compte.id)
  if (id !== c.compte.id) return <Feuille titre="Compte modifié" fermer={ICI}><p role="alert">Le compte a changé. Vérifie ton profil avant de réessayer.</p></Feuille>
  return (
    <Feuille titre="Supprimer mon compte ?" bouton="Annuler" fermer={ICI} pied={<button className="principal rouge" disabled={occupe} onClick={() => void faire(() => supprimerCompte(id).then(() => oublierAvis(id)), () => { dire('Suppression du compte confirmée.'); retour(ICI) })}>{occupe ? 'Un instant…' : 'Supprimer'}</button>}>
      <p className="attention">Le compte « {c.compte.surnom} » et ses données seront supprimés du serveur. Impossible de revenir en arrière.</p>
      <p className="petit-texte">Les données sur tes appareils restent en place. Sur ce téléphone, les archives de ce compte seront ensuite accessibles sans connexion.</p>
      <Erreur>{erreur}</Erreur>
    </Feuille>
  )
}

/** Ce que la personne accepte. Si ce texte change vraiment, augmenter ACCORD dans codes.ts. */
export function TesDonnees({ parTheme = false }: { parTheme?: boolean }) {
  const p = (titre: string, texte: ReactNode) => parTheme
    ? <details className="groupe repli"><summary className="ligne"><span className="nom-ligne">{titre}</span><Icone n="bas" /></summary><div><p>{texte}</p></div></details>
    : <div><h3>{titre}</h3><p>{texte}</p></div>
  return (
    <div className="tes-donnees">
      {p('Sur ce téléphone', 'Tu peux t’entraîner sans compte. Tes séances, ton profil et tes réglages restent sur cet appareil, y compris après une déconnexion. Sur un appareil partagé, toute personne qui ouvre l’app peut voir le profil actif. Les archives liées à un compte dans « Rangé ici » demandent une connexion à ce compte. Les anciennes archives sans compte sont accessibles en mode déconnecté.')}
      {p('Synchronisation', 'Avec un compte et ton accord, le serveur reçoit tes séances terminées et leurs notes, programmes, planning sportif, exercices, profil, objectifs, achats et trophées. Tu peux les retrouver sur tes autres téléphones. Une séance en cours, tes préférences de chronomètre et les champs de gêne ou de douleur ne sont pas synchronisés.')}
      {p('Données sensibles', 'Tes entraînements et tes notes peuvent révéler des informations sur ta santé. Ton âge, ta taille, tes pesées et ton objectif de poids restent sur ce téléphone sauf si tu actives leur envoi. Tu peux le désactiver dans Compte. Après confirmation, ces données sont retirées de la base active du compte et restent sur tes appareils.')}
      {p('Accès au compte', 'Le serveur conserve ton surnom, tes dates de création et d’accord, les sessions de tes appareils et des empreintes de codes. Pour tes clés d’accès, il garde des identifiants, les clés publiques et des dates d’utilisation. Une empreinte de ton adresse internet sert à limiter les essais de connexion. Les entrées expirées sont prévues pour le nettoyage nocturne.')}
      {p('Invitations et partage', 'Un lien d’invitation montre le surnom de la personne qui invite. Il expire après 14 jours et peut être annulé avant utilisation. Après acceptation des deux côtés, tes contacts dans Ma ville voient ton surnom. Tu peux retirer un contact.')}
      {p('Ma ville', 'Sur un nouveau compte, accepter ces conditions active le partage de ta fiche avec tes contacts. Les comptes antérieurs à cette mise à jour repartent masqués. Elle peut montrer ton personnage, tes étoiles, le nombre de séances et jusqu’à cinq séances récentes. Tes réglages contrôlent les dates, les trophées datés, les exercices et séries, les sports avec durée et distance, et la place fictive sur la carte. La fiche ne contient ni les charges ni tes notes. « Me cacher » agit sur tout le compte après confirmation du serveur. Une copie déjà consultée hors ligne peut rester visible jusqu’à sa prochaine actualisation.')}
      {p('Avis et outils IA', 'Quand tu envoies un avis, la personne qui gère l’app reçoit ton texte, ton choix, ton surnom, la date et la version de l’app. Elle peut copier le texte sans ton surnom dans un outil d’IA pour regrouper les demandes. Les avis restent jusqu’à leur suppression ou celle du compte. Si tu colles un bilan ou un programme dans une IA externe, le service choisi reçoit ce que tu colles. Relis le texte avant de l’envoyer.')}
      {p('Suivi du service', 'Deux compteurs par jour mesurent les demandes venant de l’ancienne adresse et certaines pannes de synchronisation. Ils ne contiennent ni identifiant ni séance. Leur nettoyage est prévu après 30 jours.')}
      {p('Hébergement et accès', 'Le service de comptes utilise Cloudflare et son réseau mondial. La personne qui gère l’app a accès aux données de la base, y compris à tes séances. L’app ne permet pas de vérifier la localisation de toutes les copies techniques ni leur durée de conservation.')}
      {p('Durées', 'Les versions archivées de tes séances et programmes sont récupérables pendant 30 jours. Les bravos sont affichés pendant 30 jours et leur nettoyage est prévu après 60 jours. Les copies locales avant réunion sont prévues pour 30 jours. Une archive rangée à part reste sur l’appareil jusqu’à sa suppression ou sa reprise.')}
      {p('Exporter ou supprimer', 'Dans Compte, tu peux modifier ton surnom, gérer tes accès, exporter les données du compte et les versions disponibles ou demander la suppression du compte. L’export du compte ne remplace pas une sauvegarde locale. Seule la confirmation du serveur atteste la suppression dans la base active. Elle n’efface pas les données locales, les copies techniques ni les fichiers déjà partagés. Après suppression confirmée, les archives de ce compte sur ce téléphone sont récupérables hors compte.')}
      {p('Sauvegardes locales', 'Le fichier de sauvegarde JSON contient aussi tes gênes et tes pesées si tu les as renseignées. Garde-le dans un endroit privé. L’option « Tout effacer » concerne le profil actif et les archives locales accessibles. Elle ne supprime pas ton compte sur le serveur.')}
    </div>
  )
}
