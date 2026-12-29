import { useState } from 'react'
import { lookDe, maTenue, ouEst, SPORT_NOM } from '../atelier'
import type { Donnees } from '../donnees/base'
import { SERVEUR, useConnexion } from '../compte/client'
import { solde } from '../donnees/boutique'
import { catalogue } from '../donnees/exercices'
import { minutes } from '../donnees/programme'
import { texteNombre } from '../donnees/seance'
import { debutJour, enDate, journee, lundi, nomCase, plusJours, sansJour, semaineDe, texteJour } from '../donnees/semaine'
import { trophees } from '../donnees/trophees'
import { NOM } from '../identite'
import { Bravos, Vue } from './Amis'
import { Etoiles } from './Boutique'
import { Bulle } from './Bulle'
import { Ecran, Icone } from './Cadre'
import { Drapeau } from './Drapeau'
import { CADRAGES, Portrait } from './Portrait'
import { installee, Installer } from './Installer'
import { Lancer, type Props as DuProgramme } from './Programme'
import { Bande, DIT, lettre, majuscule } from './Semaine'

type Props = Pick<DuProgramme, 'd' | 'page' | 'demarrer' | 'changerPreferences'>

/** L'accueil : la salle, la semaine, et la séance du jour à lancer. Le reste se fait dans Programme. */
export function Salle({ d, page, ...lancer }: Props) {
  if (!d.profil) {
    return (
      <Ecran titre={NOM} logo={<Drapeau />} classe="accueil" pied={<a className="principal" href="#/salle/mode">Commencer</a>}>
        <div className="portrait"><img className="plein" src={`${import.meta.env.BASE_URL}3d/lieux/depart.webp`} alt="Deux personnages dans la salle en plein air" /></div>
        {SERVEUR && <a className="secondaire" href="#/moi/compte">J’ai un compte ou un code</a>}
        {!installee() && <Installer />}
      </Ecran>
    )
  }
  const gagnes = trophees(d.historique, d.buts), p = d.programme, cat = catalogue(d.perso)
  const quoi = page[0] === 'lancer' && !d.encours ? page[1] : undefined, seance = p?.seances.find((s) => s.id === quoi && s.exercices.length)
  return (
    <>
      <Ecran titre="Ma salle" choix="salle/mode" classe="accueil" action={<Vue ici="moi" d={d} />}>
        <Moi d={d} accueil />
        <Plan d={d} />
        <div className="deux">
          <a className="tuile" href="#/salle/boutique"><Icone n="sac" /><span><b>Boutique</b><small>{texteNombre(solde(d.historique, d.boutique))} points</small></span></a>
          <a className="tuile" href="#/salle/trophees"><Icone n="coupe" /><span><b>Trophées</b><small>{gagnes.filter((t) => t.le).length} sur {gagnes.length}</small></span></a>
        </div>
      </Ecran>
      {p && quoi && (seance || cat.get(quoi)?.cardio) && <Lancer key={quoi} {...lancer} d={d} prog={p} cat={cat} seance={seance} cardio={seance ? undefined : quoi} fermer="salle" />}
    </>
  )
}

/** Mon personnage, là où j'ai fait ma dernière séance, avec la pose choisie. Un bouton pour le changer. À l'accueil, aussi les étoiles et les bravos ; dans « Mon profil », mon surnom, comme mes amis le voient. */
export function Moi({ d, accueil }: { d: Donnees; accueil?: boolean }) {
  const t = maTenue(d), ou = ouEst(d), surnom = useConnexion()?.compte.surnom
  return (
    <Portrait ou={t.pose ? { ...ou, geste: t.pose } : ou} look={lookDe(t, d.profil!.personnage)} materiel={t.materiel} cadrage={CADRAGES.corps} nom={`Ton personnage, ${SPORT_NOM[ou.lieu]}`}>
      {accueil && SERVEUR && <span className="ses-etoiles"><Etoiles historique={d.historique} /></span>}
      {accueil && <Bravos d={d} />}
      {!accueil && surnom && <span className="mon-nom"><Bulle nom={surnom} b={t.bulle} /></span>}
      <a className="modifier" href="#/moi/personnage" aria-label="Modifier mon personnage"><Icone n="crayon" /></a>
    </Portrait>
  )
}

/** Ce qui tient dans le cadre, qui garde toujours la même taille : avec le bouton, puis sans. */
const LIGNES = [2, 4]
/**
 * La semaine du programme suivi. Toucher un jour en montre le détail, toucher le détail ouvre le programme.
 * « Commencer » n'est là qu'aujourd'hui, tant qu'il reste quelque chose à faire. Sans lui, le texte prend sa place : le cadre ne change pas de taille.
 */
function Plan({ d }: { d: Donnees }) {
  const t = Date.now(), ce = debutJour(t)
  const [jour, setJour] = useState(ce)
  const p = d.programme, semaine = lundi(jour)
  if (!p || sansJour(p, t)) {
    return <a className="plan-vide" href={p ? `#/programme/${p.id}` : '#/programme'}><Icone n="calendrier" /><b>{p ? 'Choisis tes jours' : d.autres.length ? 'Choisis un programme' : 'Crée ton programme'}</b><Icone n="droite" /></a>
  }
  const cat = catalogue(d.perso), { etats, enPlus } = semaineDe(p, d.historique, t, jour)
  const l = etats.filter((x) => x.c.t === jour), plus = enPlus.filter((f) => debutJour(f.debut) === jour)
  const suivant = jour === ce && !d.encours ? journee(p, d.historique, t).aFaire[0] : undefined
  const lignes = [
    // ce qui reste à faire d'abord : s'il y en a trop, c'est ce qu'il faut voir
    ...[...l].sort((x, y) => Number(x.etat === 'fait') - Number(y.etat === 'fait')).map(({ c, etat }) => {
      const e = DIT[etat], s = 'seance' in c && p.seances.find((x) => x.id === c.seance)
      return <span key={c.id}>{s ? <><i className="badge petit">{lettre(p, s.id)}</i><b>{s.nom}</b>{!e && <small>{minutes(s, cat)}{'\u00a0'}min</small>}</> : <><i className="badge petit"><Icone n="coeur" /></i><b>{nomCase(c, p, cat)}</b></>}{e && <em className={e === 'fait' ? 'fini' : ''}>{e}</em>}</span>
    }),
    ...plus.map((f) => <span key={f.id}><b>{f.nom}</b><em className="fini">fait</em></span>),
  ]
  const place = LIGNES[suivant ? 0 : 1], trop = lignes.length - place
  return (
    <section className="plan">
      <Bande prog={p} cat={cat} d={d} suivi semaine={semaine} choisi={jour} toucher={setJour} changerSemaine={(l) => setJour(l === lundi(t) ? ce : plusJours(l, 0))} />
      <div className="plan-bas">
        <a href={`#/programme/${p.id}/jour/${enDate(jour)}`} aria-live="polite">
          <span className="plan-jour">{jour === ce ? 'Aujourd’hui' : majuscule(texteJour(jour, t))}{trop > 0 && `, et ${trop} de plus`}</span>
          <span className={`plan-quoi ${lignes.length ? '' : 'repos'}`}>{lignes.length ? lignes.slice(0, place) : <b>Repos</b>}</span>
          <Icone n="droite" />
        </a>
        {suivant && <a className="principal" href={`#/salle/lancer/${'seance' in suivant ? suivant.seance : suivant.cardio}`}><Icone n="jouer" />Commencer</a>}
      </div>
    </section>
  )
}
