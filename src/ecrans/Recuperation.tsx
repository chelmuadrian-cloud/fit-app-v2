import { useEffect, useState } from 'react'
import { preparer } from '../donnees/fichiers'
import { fichierBrut, lireSecours, mettreDeCote, type Secours } from '../donnees/recuperation'
import { donner } from '../partager'
import { Ecran } from './Cadre'
import { Version } from './Restaurer'

/** Disponible même si l'ouverture normale de la base échoue. */
export function Recuperation({ erreur }: { erreur: string }) {
  const [secours, voir] = useState<Secours | null>()
  useEffect(() => {
    let actif = true
    void lireSecours().catch(() => null).then((r) => { if (actif) voir(r) })
    return () => { actif = false }
  }, [])
  return (
    <Ecran titre="Récupération" pied={<button className="principal" onClick={() => location.reload()}>Réessayer l’ouverture</button>}>
      {secours === undefined ? <p role="status">Lecture des séances…</p> :
        secours?.brutes.length ? <Secourir x={secours} /> : <p role="alert" className="erreur">{erreur}</p>}
    </Ecran>
  )
}

function Secourir({ x }: { x: Secours }) {
  const [nombre, afficher] = useState(10)
  const [sur, confirmer] = useState(false)
  const [occupe, attendre] = useState(false)
  const [copie, proposer] = useState<File>()
  const [erreur, signaler] = useState('')
  const n = x.illisibles.length
  useEffect(() => {
    if (!x.copie) return
    return preparer({ type: 'json', sauvegarde: x.copie }, (r) => {
      if ('fichier' in r) proposer(r.fichier)
      else if ('erreur' in r) signaler(r.erreur)
    })
  }, [x])
  const donnerCopie = async (brut: boolean) => {
    try { await donner(brut ? fichierBrut(x.brutes) : copie!) }
    catch { signaler('Impossible de créer le fichier. Les données sont intactes.') }
  }
  const ecarter = async () => {
    attendre(true)
    try {
      await mettreDeCote(x)
      location.reload()
    } catch {
      signaler('Mise de côté impossible. Rien n’a été retiré. Réessaie l’ouverture.')
      attendre(false)
    }
  }
  return (
    <>
      <p role="alert" className="attention">Ouverture en lecture seule. Rien n’a été supprimé.</p>
      <p>{x.saines.length > 1 ? `${x.saines.length} séances lisibles` : `${x.saines.length} séance lisible`} · {n > 1 ? `${n} illisibles` : `${n} illisible`}</p>
      <p className="petit-texte">Garde les fichiers en lieu privé. Le fichier brut contient toutes les séances terminées, même illisibles. Il sert à les examiner et ne se restaure pas directement.</p>
      <button className="secondaire" onClick={() => donnerCopie(true)}>Garder la copie brute</button>
      {x.copie && <button className="secondaire" disabled={!copie} onClick={() => donnerCopie(false)}>Sauvegarder les données lisibles</button>}
      {n > 0 && (
        <>
          <p>Les séances illisibles peuvent rester à part sur ce téléphone. Tu les retrouveras dans Sauvegarde, hors de l’historique et de la synchronisation.</p>
          {sur ? <div className="deux">
            <button className="secondaire" disabled={occupe} onClick={() => confirmer(false)}>Annuler</button>
            <button className="secondaire" disabled={occupe} onClick={ecarter}>Confirmer</button>
          </div> : <button className="secondaire" onClick={() => confirmer(true)}>Mettre de côté les séances illisibles</button>}
        </>
      )}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {x.saines.slice(0, nombre).map((f, i) => <Version key={f.id} nom={`Séance ${i + 1}`} f={f} />)}
      {x.saines.length > nombre && <button className="secondaire" onClick={() => afficher(nombre + 20)}>Voir la suite</button>}
    </>
  )
}
