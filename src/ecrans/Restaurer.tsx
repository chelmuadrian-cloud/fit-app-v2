import { useState } from 'react'
import { ConflitRestauration, type Ecriture } from '../donnees/base'
import { restauration, type Apercu } from '../donnees/restauration'
import { texteDuree, texteSeries, type SeanceFaite } from '../donnees/seance'
import { retour } from '../navigation'
import { Compteur, Feuille, Segments } from './Cadre'

const date = (t: string | number) => new Date(t).toLocaleString('fr-CH', { dateStyle: 'medium', timeStyle: 'short' })

export function Version({ nom, f }: { nom: string; f: SeanceFaite }) {
  return (
    <div className="petit-texte">
      <b>{nom} · {f.nom}</b>
      <p>{date(f.debut)} · {texteDuree(f.fin - f.debut)}{f.ressenti && ' · ' + f.ressenti}</p>
      {f.sport?.metres && <p>{f.sport.metres} m</p>}
      {f.exercices.map((e, i) => (
        <p key={i}>{e.nom} · {texteSeries(e.series, e.unite, e.deux)}
          {e.echauffement && <> · échauffement {texteSeries(e.echauffement, e.unite, e.deux)}</>}{e.note && ' · ' + e.note}
        </p>
      ))}
    </div>
  )
}

type Props = { a: Apercu; fermer: () => void; enregistrer: (x: Ecriture) => Promise<void>; dire: (m: string) => void }

export function Restaurer({ a, fermer, enregistrer, dire }: Props) {
  const [remplacer, choisir] = useState(new Set<string>())
  const [i, voir] = useState(0)
  const [occupe, attendre] = useState(false)
  const [erreur, signaler] = useState('')
  const { vue, fichier: f, conflits } = a
  const x = conflits[i]
  const importer = async () => {
    if (occupe) return
    attendre(true)
    try {
      await enregistrer(restauration(a, remplacer))
      dire('Sauvegarde restaurée.')
      retour('moi')
    } catch (e) {
      signaler(e instanceof ConflitRestauration ? e.message : 'Restauration interrompue. Vérifie tes données et la place disponible.')
      attendre(false)
    }
  }
  return (
    <Feuille titre="Restaurer" bouton="Annuler" fermer={fermer}
      pied={!vue.encours && <button className="principal" disabled={occupe} onClick={importer}>{occupe ? 'Restauration…' : remplacer.size ? `Restaurer et remplacer ${remplacer.size} séance${remplacer.size > 1 ? 's' : ''}` : 'Restaurer'}</button>}>
      {vue.encours && <p role="alert" className="attention">Termine d’abord ta séance en cours. Elle reste sur ce téléphone.</p>}
      {erreur && <p role="alert" className="erreur">{erreur}</p>}
      <ul className="liste">
        <li><span className="ligne"><span>Fichier du</span><em>{date(f.creeLe)}</em></span></li>
        <li><span className="ligne"><span>Programmes</span><em>{f.autres.length + (f.programme ? 1 : 0)}</em></span></li>
        <li><span className="ligne"><span>Séances à ajouter</span><em>{a.ajouts.length}</em></span></li>
        <li><span className="ligne"><span>Déjà identiques</span><em>{a.identiques}</em></span></li>
        <li><span className="ligne"><span>Versions différentes</span><em>{conflits.length}</em></span></li>
      </ul>
      {vue.profil && <p className="attention">Ton profil et tes programmes seront remplacés. Une copie locale restera disponible dans Sauvegarde jusqu’à la prochaine restauration ou l’effacement.</p>}
      {vue.profil && <p className="petit-texte">Tes achats et trophées sont réunis. Les réglages de sport et les gênes du fichier remplacent ceux d’ici s’ils sont présents.</p>}
      {x && (
        <>
          <p>Pour chaque différence, garde la version de ce téléphone ou choisis celle du fichier. Par défaut, la version du téléphone reste.</p>
          {conflits.length > 1 && <Compteur nom="Différence" texte={`${i + 1}/${conflits.length}`} valeur={i} min={0} max={conflits.length - 1} pas={1} changer={voir} />}
          <Version nom="Téléphone" f={x.ici} />
          <Version nom="Fichier" f={x.fichier} />
          {vue.profil && !occupe && <Segments nom="Version à garder" choix={[['ici', 'Téléphone'], ['fichier', 'Fichier']]} valeur={remplacer.has(x.ici.id) ? 'fichier' : 'ici'} choisir={(choix) => {
            const ids = new Set(remplacer)
            if (choix === 'fichier') ids.add(x.ici.id)
            else ids.delete(x.ici.id)
            choisir(ids)
          }} />}
        </>
      )}
    </Feuille>
  )
}
