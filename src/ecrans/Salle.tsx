import { useState } from 'react'
import type { Donnees, Ecriture } from '../donnees/base'
import { SERVEUR } from '../compte/client'
import { solde } from '../donnees/boutique'
import { catalogue } from '../donnees/exercices'
import { minutes } from '../donnees/programme'
import { texteNombre } from '../donnees/seance'
import { contenu, etatSemaine, JOURS_SEMAINE, nomCase, numeroJour } from '../donnees/semaine'
import { trophees } from '../donnees/trophees'
import { NOM } from '../identite'
import { Etoiles, VueSalle } from './Boutique'
import { Ecran, Icone } from './Cadre'
import { installee, Installer } from './Installer'
import { Bande, DIT, lettre, majuscule } from './Semaine'

/** L'accueil : la salle, la semaine. On regarde ici, on agit dans Programme. */
export function Salle({ d, ecrire }: { d: Donnees; ecrire: (x: Ecriture) => void }) {
  if (!d.profil) {
    return (
      <Ecran titre={NOM} classe="accueil" pied={<a className="principal" href="#/salle/mode">Commencer</a>}>
        <VueSalle d={d} ecrire={ecrire} />
        {SERVEUR && <a className="secondaire" href="#/moi/compte">J’ai un code</a>}
        {!installee() && <Installer />}
      </Ecran>
    )
  }
  const gagnes = trophees(d.historique, d.buts)
  return (
    <Ecran titre="Ma salle" choix="salle/mode" classe="accueil" action={<Etoiles historique={d.historique} />}>
      <VueSalle d={d} ecrire={ecrire} />
      <Plan d={d} />
      <div className="deux">
        <a className="tuile" href="#/salle/boutique"><Icone n="sac" /><span><b>Boutique</b><small>{texteNombre(solde(d.historique, d.boutique))} points</small></span></a>
        <a className="tuile" href="#/salle/trophees"><Icone n="coupe" /><span><b>Trophées</b><small>{gagnes.filter((t) => t.le).length} sur {gagnes.length}</small></span></a>
      </div>
    </Ecran>
  )
}

/** La semaine du programme suivi. Toucher un jour en montre le détail, toucher le détail ouvre le programme. */
function Plan({ d }: { d: Donnees }) {
  const t = Date.now(), ce = numeroJour(t)
  const [jour, setJour] = useState(ce)
  const p = d.programme
  if (!p?.plan.length) {
    return <a className="plan-vide" href={p ? `#/programme/${p.id}` : '#/programme'}><Icone n="calendrier" /><b>{p ? 'Choisis tes jours' : d.autres.length ? 'Choisis un programme' : 'Crée ton programme'}</b><Icone n="droite" /></a>
  }
  const cat = catalogue(d.perso), etats = etatSemaine(p, d.historique, d.sauts, t)
  const l = contenu(p, jour)
  return (
    <section className="plan">
      <Bande prog={p} cat={cat} d={d} suivi choisi={jour} toucher={setJour} />
      <a href={`#/programme/${p.id}`} aria-live="polite">
        <span className="plan-jour">{jour === ce ? 'Aujourd’hui' : majuscule(JOURS_SEMAINE[jour])}</span>
        <span className="plan-quoi">
          {l.length === 0 && <b>Repos</b>}
          {l.map((c) => {
            const e = DIT[etats.find((x) => x.c.id === c.id)!.etat]
            const s = 'seance' in c && p.seances.find((x) => x.id === c.seance)
            return <span key={c.id}>{s ? <><i className="badge petit">{lettre(p, s.id)}</i><b>{s.nom}</b>{!e && <small>{minutes(s, cat)}{'\u00a0'}min</small>}</> : <><i className="badge petit"><Icone n="coeur" /></i><b>{nomCase(c, p, cat)}</b></>}{e && <em className={e === 'fait' ? 'fini' : ''}>{e}</em>}</span>
          })}
        </span>
        <Icone n="droite" />
      </a>
    </section>
  )
}
