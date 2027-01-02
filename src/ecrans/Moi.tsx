import { useState } from 'react'
import { ConflitRestauration, type Donnees, type Ecriture } from '../donnees/base'
import { LIEUX, NIVEAUX, OBJECTIFS, PERSONNAGES } from '../donnees/profil'
import { texteNombre } from '../donnees/seance'
import { SPORTS } from '../donnees/sport'
import { SERVEUR, useConnexion, useCoupe, type Connexion } from '../compte/client'
import { ESSAI } from '../identite'
import { ajouterExemple, enleverExemple, exempleLa } from '../donnees/exemple-essai'
import type { Disponibilite } from '../hors-ligne/enregistrer'
import { NOMBRE_QUESTIONS } from '../navigation'
import { useSynchro } from '../synchro/moteur'
import { Ecran, Feuille, Icone, Ligne, Vide } from './Cadre'
import { Compte, TesDonnees } from './Compte'
import { Genes } from './Genes'
import { PersonnagesEssai } from './PersonnagesEssai'
import { Personnage } from './Personnage'
import { installee, Installer } from './Installer'
import { MonPoids } from './Poids'
import { Peser } from './Objectifs'
import { Mesures, UneReponse } from './Questions'
import { BulleAvis, TonAvis } from './Retours'
import { Sauvegarde } from './Sauvegarde'
import { LigneSoutien, Soutenir } from './Soutien'

type Props = {
  d: Donnees
  page: string[]
  pret: Disponibilite | null
  enregistrer: (x: Ecriture) => Promise<void>
  ecrire: (x: Ecriture, annulable?: { texte: string; refaire?: Ecriture }) => void
  dire: (texte: string) => void
  effacer: () => Promise<void>
}

export function Moi({ d, page, pret, enregistrer, ecrire, dire, effacer }: Props) {
  const p = d.profil
  const poids = d.pesees.at(-1)?.kg, genes = d.genes.length
  const connexion = useConnexion(), coupe = useCoupe(), { quoi } = useSynchro()
  if (ESSAI && page[0] === 'personnages') return <PersonnagesEssai />
  if (SERVEUR && page[0] === 'compte') return <Compte d={d} page={page.slice(1)} dire={dire} />
  if (p && page[0] === 'poids') return <MonPoids d={d} page={page.slice(1)} racine="moi/poids" retour="moi/profil" apresPesee="moi/profil" ecrire={ecrire} />
  if (p && page[0] === 'genes') return <Genes d={d} page={page.slice(1)} ecrire={ecrire} />
  if (p && page[0] === 'personnage') return <Personnage d={d} ecrire={ecrire} depart={page[1] === 'depart'} />
  const n = page[0] === 'question' ? Number(page[1]) : 0, sportif = !!p && (p.rapide || d.sport.mode === 'sport')
  if (p && (page[0] === 'profil' || n)) return (
    <>
      <Ecran titre="Mon entraînement" retour="moi" classe="compact entrainement">
        {sportif && <ul className="liste"><Ligne nom="Sport principal" valeur={SPORTS[d.sport.principal ?? 'basket'].nom} vers="salle/sport" /></ul>}
        <Mesures b={p} choisir={(x) => ecrire({ profil: { ...p, ...x } })}
          poids={<a className="ligne" href="#/moi/profil/poids"><span className="nom-ligne">Poids</span><em>{poids ? `${texteNombre(poids)}\u00a0kg` : 'À noter'}</em><Icone n="droite" /></a>}
          genes={<a className="ligne" href="#/moi/genes"><span className="nom-ligne">Gênes et douleurs</span><em>{genes ? `${genes} zone${genes > 1 ? 's' : ''}` : 'Aucune'}</em><Icone n="droite" /></a>} />
        {!p.rapide && (
          <ul className="liste">
            <Ligne nom="But" valeur={OBJECTIFS[p.objectif].nom} vers="moi/question/1" />
            <Ligne nom="Niveau" valeur={NIVEAUX[p.niveau].nom} vers="moi/question/2" />
            <Ligne nom="Lieu" valeur={p.lieu === 'maison' ? `${LIEUX[p.lieu].nom} (${p.materiel.length || 'sans matériel'})` : LIEUX[p.lieu].nom} vers="moi/question/3" />
            <Ligne nom="Jours par semaine" valeur={String(p.jours)} vers="moi/question/4" />
            <Ligne nom="Durée d’une séance" valeur={`${p.duree}\u00a0min`} vers="moi/question/5" />
          </ul>
        )}
        {!p.rapide && <p className="petit-texte">Ces réglages servent aux prochaines propositions. Tes programmes actuels restent inchangés.</p>}
      </Ecran>
      {n >= 1 && n < NOMBRE_QUESTIONS && <UneReponse key={n} n={n} profil={p} changer={(profil) => ecrire({ profil })} />}
      {page[1] === 'poids' && <Peser d={d} fermer="moi/profil" courbe="moi/poids" ecrire={ecrire} />}
    </>
  )
  return (
    <>
      <Ecran titre="Mon profil" classe="accueil compact" action={<BulleAvis />}>
        {!p && <Vide n="cible" action={<a className="principal" href="#/salle/mode">Commencer</a>}>Quelques questions pour te connaître.</Vide>}
        <div className="cadre-profil defile">
          {p && (
            <ul className="liste">
              <Ligne nom="Mon personnage" valeur={PERSONNAGES[p.personnage]} vers="moi/personnage" />
              <Ligne nom="Mon entraînement" valeur={sportif ? SPORTS[d.sport.principal ?? 'basket'].nom : OBJECTIFS[p.objectif].nom} vers="moi/profil" />
            </ul>
          )}
          <ul className="liste">
            {SERVEUR && <Ligne nom="Compte" valeur={connexion ? (quoi === 'accord' ? 'À activer' : quoi === 'choix' ? 'À choisir' : connexion.compte.surnom) : coupe ? 'Déconnecté' : 'Facultatif'} vers="moi/compte" />}
            <Ligne nom="Sauvegarde" vers="moi/sauvegarde" />
            {!installee() && <Ligne nom="Installer l’app" vers="moi/installer" />}
          </ul>
          <ul className="liste">
            {ESSAI && <Ligne nom="Comparer les personnages" vers="moi/personnages" />}
            {ESSAI && p && !d.encours && <Ligne nom="6 séances test" valeur={exempleLa(d) ? 'Enlever' : 'Ajouter'} onClick={() => ecrire(exempleLa(d) ? enleverExemple(d) : ajouterExemple(d, Date.now()))} />}
            <li><span className="ligne"><span>Version</span><em>{__VERSION__}{ESSAI ? ' · essai' : ''}</em></span></li>
            <Ligne nom="Hors ligne" vers="moi/hors-ligne" valeur={!pret ? 'Non vérifié' : pret.coeur && pret.trois && pret.carte ? 'Prêt' : pret.chargement ? 'Préparation…' : pret.coeur ? 'Partiel' : 'Incomplet'} />
            {(p || d.historique.length > 0) && <Ligne nom="Tout effacer" ton="danger" vers="moi/effacer" />}
          </ul>
          <ul className="liste"><Ligne nom="Données et confidentialité" vers="moi/confidentialite" /></ul>
          <LigneSoutien />
        </div>
          <footer className="credits-profil">
            <span>© 2026 Outils numériques · <a href="https://www.chelmu.ch" target="_blank" rel="noopener noreferrer">www.chelmu.ch</a></span>
            <span>Code sous licence MIT · Illustrations sous CC BY 4.0</span>
          </footer>
      </Ecran>
      {SERVEUR && page[0] === 'avis' && <TonAvis />}
      {page[0] === 'sauvegarde' && <Sauvegarde d={d} dire={dire} enregistrer={enregistrer} page={page[1]} />}
      {page[0] === 'hors-ligne' && <HorsLigne pret={pret} />}
      {page[0] === 'installer' && <Feuille titre="Installer" fermer="moi"><Installer /></Feuille>}
      {page[0] === 'soutenir' && <Soutenir />}
      {page[0] === 'confidentialite' && <Feuille titre="Données et confidentialité" bouton="Fermer" fermer="moi"><TesDonnees parTheme /></Feuille>}
      {page[0] === 'effacer' && <Effacer d={d} connexion={connexion} effacer={effacer} />}
    </>
  )
}

function HorsLigne({ pret }: { pret: Disponibilite | null }) {
  const etat = (oui?: boolean) => oui ? 'Prêt' : !pret ? 'Non vérifié' : pret.chargement ? 'Préparation…' : 'Incomplet'
  return (
    <Feuille titre="Hors ligne" fermer="moi" bouton="Fermer">
      <ul className="liste">
        <li><span className="ligne"><span>App et séances</span><em>{etat(pret?.coeur)}</em></span></li>
        <li><span className="ligne"><span>Salle 3D</span><em>{etat(pret?.trois)}</em></span></li>
        <li><span className="ligne"><span>Fond de carte</span><em>{etat(pret?.carte)}</em></span></li>
      </ul>
      <p className="petit-texte">Les détails du zoom et les coiffures se téléchargent quand tu les utilises. Les échanges avec ton compte attendent une connexion.</p>
      {pret && !pret.chargement && !(pret.coeur && pret.trois && pret.carte) &&
        <button className="secondaire" onClick={() => navigator.serviceWorker?.controller?.postMessage('verifier')}>Réessayer le téléchargement</button>}
    </Feuille>
  )
}

/** Ce qui part, une sauvegarde proposée, et un seul bouton rouge. */
function Effacer({ d, connexion, effacer }: { d: Donnees; connexion: Connexion | null; effacer: () => Promise<void> }) {
  const [erreur, setErreur] = useState('')
  const n = d.historique.length
  if (d.encours) return (
    <Feuille titre="Séance en cours" bouton="Fermer" fermer="moi">
      <p role="alert">Ta séance en cours reste sur ce téléphone. Elle n’est ni dans le fichier JSON ni dans le compte. Termine-la avant de tout effacer.</p>
      <a className="principal" href="#/salle">Retrouver ma séance</a>
    </Feuille>
  )
  return (
    <Feuille titre="Tout effacer ?" bouton="Annuler" fermer="moi" pied={<button className="principal rouge" onClick={() => effacer().catch((e) => setErreur(e instanceof ConflitRestauration ? e.message : 'Rien n’a été effacé. Réessaie.'))}>Tout effacer</button>}>
      <p className="attention">Profil, programmes, {n ? `${n} séance${n > 1 ? 's' : ''}` : 'séances'}, points et trophées. Impossible de revenir en arrière.</p>
      <p className="attention">Les copies de retour et les séances mises de côté de ce profil seront aussi effacées. Seules les archives visibles dans « Rangé ici » seront supprimées.</p>
      {connexion && <p className="petit-texte">Ce téléphone sera déconnecté. Ton compte et ce qui est déjà envoyé restent : pour les supprimer, va dans Compte.</p>}
      {connexion?.aNoter && !connexion.compte.cle && <a className="secondaire" href="#/moi/compte/connexion/code">Garder d’abord mon code de secours</a>}
      <p role="alert" className="erreur">{erreur}</p>
      {d.profil && <a className="secondaire" href="#/moi/sauvegarde/json">Sauvegarder d’abord</a>}
    </Feuille>
  )
}
