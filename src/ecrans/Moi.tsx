import { useEffect, useRef, useState } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { reunir } from '../donnees/boutique'
import { reunirPesees } from '../donnees/objectifs'
import { LIEUX, NIVEAUX, OBJECTIFS, PERSONNAGES } from '../donnees/profil'
import { texteNombre } from '../donnees/seance'
import { lireSauvegarde, type Sauvegarde as Lue } from '../donnees/sauvegarde'
import { SPORTS } from '../donnees/sport'
import { reunirButs } from '../donnees/trophees'
import { SERVEUR, useConnexion, useCoupe, type Connexion } from '../compte/client'
import { ESSAI } from '../identite'
import { NOMBRE_QUESTIONS, retour } from '../navigation'
import { donner } from '../partager'
import { useSynchro } from '../synchro/moteur'
import { lireTiroirs } from '../synchro/stock'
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
import { direFichier, fichierJson, Sauvegarde } from './Sauvegarde'
import { LigneSoutien, Soutenir } from './Soutien'

type Props = {
  d: Donnees
  page: string[]
  pret: boolean
  enregistrer: (x: Ecriture) => Promise<void>
  ecrire: (x: Ecriture, annulable?: { texte: string; refaire?: Ecriture }) => void
  dire: (texte: string) => void
  effacer: () => Promise<void>
}

export function Moi({ d, page, pret, enregistrer, ecrire, dire, effacer }: Props) {
  const p = d.profil
  const poids = d.pesees.at(-1)?.kg, genes = d.genes.length
  const [lue, setLue] = useState<Lue | null>(null)
  const fichier = useRef<HTMLInputElement>(null)
  const ouvrir = async (f?: File) => {
    if (!f) return
    const r = f.size > 20_000_000 ? { erreur: 'Ce fichier est trop gros pour être une sauvegarde.' } : lireSauvegarde(await f.text())
    if ('erreur' in r) dire(r.erreur)
    else setLue(r.sauvegarde)
  }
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
            <li><span className="ligne"><span>Version</span><em>{__VERSION__}{ESSAI ? ' · essai' : ''}{pret ? ' · hors ligne' : ''}</em></span></li>
            {(p || d.historique.length > 0) && <Ligne nom="Tout effacer" ton="danger" vers="moi/effacer" />}
          </ul>
          <ul className="liste"><Ligne nom="Données et confidentialité" vers="moi/confidentialite" /></ul>
          <LigneSoutien />
        </div>
          <footer className="credits-profil">
            <span>© 2026 Outils numériques · <a href="https://www.chelmu.ch" target="_blank" rel="noopener noreferrer">www.chelmu.ch</a></span>
            <span>Code sous licence MIT · Illustrations sous CC BY 4.0</span>
          </footer>
        <input ref={fichier} type="file" accept=".json,application/json" hidden aria-label="Fichier de sauvegarde" onChange={(e) => { void ouvrir(e.target.files?.[0]); e.target.value = '' }} />
      </Ecran>
      {SERVEUR && page[0] === 'avis' && <TonAvis />}
      {page[0] === 'sauvegarde' && !lue && <Sauvegarde d={d} dire={dire} restaurer={() => fichier.current?.click()} />}
      {page[0] === 'installer' && <Feuille titre="Installer" fermer="moi"><Installer /></Feuille>}
      {page[0] === 'soutenir' && <Soutenir />}
      {page[0] === 'confidentialite' && <Feuille titre="Données et confidentialité" bouton="Fermer" fermer="moi"><TesDonnees parTheme /></Feuille>}
      {page[0] === 'effacer' && <Effacer d={d} connexion={connexion} effacer={effacer} dire={dire} />}
      {lue && <Restaurer d={d} lue={lue} fermer={() => setLue(null)} restaurer={async () => {
        await enregistrer({ profil: lue.profil, programme: lue.programme, autres: lue.autres, pesees: reunirPesees(d.pesees, lue.pesees), perso: [...lue.perso, ...d.perso.filter((x) => !lue.perso.some((y) => y.id === x.id))], seances: lue.historique, boutique: reunir(d.boutique, lue.boutique), buts: reunirButs(d.buts, lue.buts), ...(lue.genes.length > 0 && { genes: lue.genes }), ...(lue.sport.principal && { sport: lue.sport }) }).then(() => dire('Sauvegarde restaurée.'), () => {})
        setLue(null)
        if (page[0] === 'sauvegarde') retour('moi')
      }} />}
    </>
  )
}

/** Ce que contient le fichier, avant de remplacer quoi que ce soit. */
function Restaurer({ d, lue, fermer, restaurer }: { d: Donnees; lue: Lue; fermer: () => void; restaurer: () => Promise<void> }) {
  const n = lue.autres.length + (lue.programme ? 1 : 0)
  return (
    <Feuille titre="Restaurer" bouton="Annuler" fermer={fermer} pied={<button className="principal" onClick={() => void restaurer()}>{d.profil ? 'Remplacer' : 'Restaurer'}</button>}>
      <ul className="liste">
        <li><span className="ligne"><span>Date</span><em>{new Date(lue.creeLe).toLocaleString('fr-CH', { dateStyle: 'medium', timeStyle: 'short' })}</em></span></li>
        <li><span className="ligne"><span>Programmes</span><em>{n}</em></span></li>
        <li><span className="ligne"><span>Séances faites</span><em>{lue.historique.length}</em></span></li>
        <li><span className="ligne"><span>Achats</span><em>{lue.boutique.achats.length}</em></span></li>
      </ul>
      {d.profil && <p className="petit-texte">Remplace ton profil et tes programmes. Tes séances, achats et trophées sont gardés.</p>}
    </Feuille>
  )
}

/** Ce qui part, une sauvegarde proposée, et un seul bouton rouge. */
function Effacer({ d, connexion, effacer, dire }: { d: Donnees; connexion: Connexion | null; effacer: () => Promise<void>; dire: (x: string) => void }) {
  const [erreur, setErreur] = useState('')
  const [ranges, setRanges] = useState<string[]>([])
  useEffect(() => { lireTiroirs().then((l) => setRanges(l.flatMap((x) => (x.copie ? [] : [x.nom ? `les données de ${x.nom}` : 'des données d’avant ton compte']))), () => {}) }, [])
  const n = d.historique.length
  return (
    <Feuille titre="Tout effacer ?" bouton="Annuler" fermer="moi" pied={<button className="principal rouge" onClick={() => effacer().catch(() => setErreur('Rien n’a été effacé. Réessaie.'))}>Tout effacer</button>}>
      <p className="attention">Profil, programmes, {n ? `${n} séance${n > 1 ? 's' : ''}` : 'séances'}, points et trophées. Impossible de revenir en arrière.</p>
      {ranges.length > 0 && <p className="attention">Aussi ce qui est rangé ici : {ranges.join(', ')}.</p>}
      {connexion && <p className="petit-texte">Ce téléphone sera déconnecté. Ton compte et ce qui est déjà envoyé restent : pour les supprimer, va dans Compte.</p>}
      {connexion?.aNoter && !connexion.compte.cle && <a className="secondaire" href="#/moi/compte/connexion/code">Garder d’abord mon code de secours</a>}
      <p role="alert" className="erreur">{erreur}</p>
      {d.profil && <button className="secondaire" onClick={() => { const f = fichierJson(d); void donner(f).then((r) => { const m = direFichier(r, f); if (m) dire(m) }) }}>Sauvegarder d’abord</button>}
    </Feuille>
  )
}
