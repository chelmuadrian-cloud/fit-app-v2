import { lookDe, maTenue, ouEst, SPORT_NOM } from '../atelier'
import type { Donnees } from '../donnees/base'
import { SERVEUR, useConnexion } from '../compte/client'
import { solde } from '../donnees/boutique'
import { catalogue } from '../donnees/exercices'
import { minutes } from '../donnees/programme'
import { bilanPartiel, texteNombre } from '../donnees/seance'
import { affichageJour, debutJour, enDate, faitQuand, JOURS_SEMAINE, journee, lireDate, lundi, nomCardio, nomCase, numeroJour, plusJours, prochaine, sansJour, seancePrete, semaineDe, texteJour, texteJourCourt } from '../donnees/semaine'
import { trophees } from '../donnees/trophees'
import { ESSAI, NOM } from '../identite'
import { Bravos, Vue } from './AccueilAmis'
import { Etoiles } from './Boutique'
import { Bulle } from './Bulle'
import { Ecran, Icone, useChoix } from './Cadre'
import { Drapeau } from './Drapeau'
import { CADRAGES, Portrait } from './Portrait'
import { installee, Installer } from './Installer'
import { differe } from './Differe'
import type { Contexte, Props as DuProgramme } from './Programme'
import { Bande, DepartSeance, DIT, LeMois, majuscule, UnJour } from './Semaine'

const Lancer = differe(() => import('./Programme').then((m) => m.Lancer))

/** L'accueil : la salle, le calendrier, et la séance du jour à lancer. C'est le seul calendrier : ce que contient le programme est dans « Programme ». */
export function Salle(props: DuProgramme) {
  const { d, page } = props
  if (!d.profil) {
    return (
      <Ecran titre={NOM} logo={<Drapeau />} classe="accueil" pied={<a className="principal" href="#/salle/mode">Commencer</a>}>
        <div className="portrait"><img className="plein" src={`${import.meta.env.BASE_URL}3d/lieux/depart.webp`} alt="Deux personnages dans la salle en plein air" /></div>
        {ESSAI && <a className="secondaire" href="#/salle/amis">Voir ma ville</a>}
        {SERVEUR && <a className="secondaire" href="#/moi/compte">J’ai un compte ou un code</a>}
        {!installee() && <Installer compact />}
      </Ecran>
    )
  }
  const gagnes = trophees(d.historique, d.buts), p = d.programme, cat = catalogue(d.perso)
  const c: Contexte | null = p && { ...props, profil: d.profil, prog: p, cat, racine: `programme/${p.id}` }
  if (c && page[0] === 'mois') return <LeMois {...c} suite={page.slice(1)} />
  const quoi = page[0] === 'lancer' && !d.encours ? page[1] : undefined, seance = p?.seances.find((s) => s.id === quoi && seancePrete(s))
  const date = page[0] === 'jour' ? lireDate(page[1]) : null
  return (
    <>
      <Ecran titre="Ma salle" choix="salle/mode" classe="accueil" action={<Vue ici="moi" d={d} />}>
        <Moi d={d} accueil />
        <Plan d={d} demarrer={props.demarrer} />
        <div className="deux">
          <a className="tuile" href="#/salle/boutique"><Icone n="sac" /><span><b>Boutique</b><small>{texteNombre(solde(d.historique, d.boutique))} points</small></span></a>
          <a className="tuile" href="#/salle/trophees"><Icone n="coupe" /><span><b>Trophées</b><small>{gagnes.filter((t) => t.le).length} sur {gagnes.length}</small></span></a>
        </div>
      </Ecran>
      {c && date && <UnJour key={date} {...c} suite={page.slice(2)} base="salle" ici={`salle/jour/${date}`} date={date} />}
      {c && quoi && (seance || cat.get(quoi)?.cardio) && <Lancer key={quoi} {...c} seance={seance} cardio={seance ? undefined : quoi} fermer="salle" />}
    </>
  )
}

/** Mon personnage, là où j'ai fait ma dernière séance, avec la pose choisie. Un bouton pour le changer. À l'accueil, aussi les étoiles et les bravos ; dans « Mon profil », mon surnom, comme mes amis le voient. */
export function Moi({ d, accueil }: { d: Donnees; accueil?: boolean }) {
  const t = maTenue(d), ou = ouEst(d), surnom = useConnexion()?.compte.surnom
  return (
    <Portrait accueil={accueil} ou={t.pose ? { ...ou, geste: t.pose } : ou} look={lookDe(t, d.profil!.personnage)} materiel={t.materiel} cadrage={CADRAGES.corps} nom={`Ton personnage, ${SPORT_NOM[ou.lieu]}`}>
      {accueil && (SERVEUR || ESSAI) && <span className="ses-etoiles"><Etoiles historique={d.historique} /></span>}
      {accueil && <Bravos d={d} />}
      {!accueil && surnom && <span className="mon-nom"><Bulle nom={surnom} b={t.bulle} /></span>}
      <a className="modifier" href="#/moi/personnage" aria-label="Modifier mon personnage"><Icone n="crayon" /></a>
    </Portrait>
  )
}

/** « demain », puis « ven 1 janv. » */
const bientot = (jour: number, ce: number) => (jour === plusJours(ce, 1) ? 'demain' : texteJourCourt(jour))

/**
 * Le calendrier. Toucher un jour en montre le détail, toucher le détail ouvre ce jour.
 * Le cadre garde toujours la même taille : en bas, « Commencer » s'il reste quelque chose à faire aujourd'hui, sinon ce qui vient ensuite.
 */
function Plan({ d, demarrer }: Pick<DuProgramme, 'd' | 'demarrer'>) {
  const t = Date.now(), ce = debutJour(t)
  const [jour, setJour] = useChoix('jour', ce)
  const p = d.programme, semaine = lundi(jour)
  if (!p || (!p.seances.length && sansJour(p, t))) {
    return <a className="plan-vide" href={p || !d.autres.length ? '#/programme' : '#/programme/choisir'}><Icone n="calendrier" /><b>{p ? 'Crée ta première séance' : d.autres.length ? 'Choisis un programme' : 'Crée ton programme'}</b><Icone n="droite" /></a>
  }
  const cat = catalogue(d.perso), { etats } = semaineDe(p, d.historique, t, jour)
  const { reste, decalees, faites: ceJour } = affichageJour(etats, d.historique, jour), j = jour === ce && !d.encours ? journee(p, d.historique, t) : null
  const aPlanifier = !reste.length && !ceJour.length && sansJour(p, t) && jour >= ce
  // Regrouper les séances terminées sans masquer une séance partielle du même nom.
  const faites = new Map<string, number>()
  const partielles = []
  for (const f of ceJour) {
    const detail = bilanPartiel(f)
    if (detail) partielles.push({ id: f.id, nom: f.nom, detail })
    else faites.set(f.nom, (faites.get(f.nom) ?? 0) + 1)
  }
  const lignes = [
    // ce qui reste à faire d'abord : s'il y en a trop, c'est ce qu'il faut voir
    ...reste.map(({ c, etat }) => {
      const s = 'seance' in c && p.seances.find((x) => x.id === c.seance)
      return <span key={c.id}><b>{'seance' in c ? nomCase(c, p, cat) : nomCardio(cat.get(c.cardio)?.nom ?? 'Cardio')}</b>{s && !seancePrete(s) && !c.saute ? <em>À compléter</em> : DIT[etat] ? <em>{DIT[etat]}</em> : <small>{s ? minutes(s, cat, d.preferences.mode, d.preferences.tempo) : 'cardio' in c && c.minutes}{'\u00a0'}min</small>}</span>
    }),
    ...partielles.map((f) => <span key={f.id}><b>{f.nom}</b><em className="fini">✓ {f.detail}</em></span>),
    ...[...faites].map(([nom, n]) => <span key={`fait-${nom}`}><b>{nom}</b>{n > 1 && <small>{n} fois</small>}<em className="fini">fait</em></span>),
    ...decalees.map(({ c, f }) => <span key={c.id}><b>{nomCase(c, p, cat)}</b><em>{bilanPartiel(f!) ?? faitQuand(f!)}</em></span>),
  ]
  const suivant = j?.aFaire[0], manque = !suivant && j?.manquee, apres = jour === ce && !suivant && !manque ? prochaine(p, d.historique, t) : null
  const aLancer = suivant && 'seance' in suivant && p.seances.find((s) => s.id === suivant.seance)
  return (
    <section className="plan">
      <Bande prog={p} cat={cat} d={d} semaine={semaine} choisi={jour} toucher={setJour} changerSemaine={(l) => setJour(l === lundi(t) ? ce : l)} mois="salle/mois" />
      <div className="plan-bas">
        <a href={`#/salle/jour/${enDate(jour)}`} aria-live="polite">
          <span className="plan-jour">{jour === ce ? 'Aujourd’hui' : majuscule(texteJour(jour, t))}{lignes.length > 2 && `, et ${lignes.length - 2} de plus`}</span>
          <span className={`plan-quoi ${lignes.length || aPlanifier ? '' : 'repos'}`}>{lignes.length ? lignes.slice(0, 2) : aPlanifier ? <b className="prevoir-date">Prévoir une séance</b> : <b>Repos</b>}</span>
          <Icone n="droite" />
        </a>
        {aLancer && <DepartSeance s={aLancer} d={d} cat={cat} demarrer={demarrer} vers={`#/salle/lancer/${aLancer.id}`} />}
        {suivant && 'cardio' in suivant && <a className="principal" href={`#/salle/lancer/${suivant.cardio}`}><Icone n="jouer" />Commencer</a>}
        {manque && <a className="ensuite" href={`#/salle/jour/${enDate(manque.t)}/${manque.id}`}>Pas fait {JOURS_SEMAINE[numeroJour(manque.t)]} : <b>{nomCase(manque, p, cat)}</b></a>}
        {apres && <a className="ensuite" href={`#/salle/jour/${enDate(apres.t)}`}>Prochaine : <b>{nomCase(apres, p, cat)}</b>, {bientot(apres.t, ce)}</a>}
      </div>
    </section>
  )
}
