import { useEffect, useRef, useState } from 'react'
import { proprietaireDe, type Donnees, type Ecriture } from '../donnees/base'
import { preparer, type Resultat } from '../donnees/fichiers'
import { copiesDisponibles, fichierBrut, lireEcartees } from '../donnees/recuperation'
import { comparer, copieAvantRestauration, type Apercu } from '../donnees/restauration'
import { creerSauvegarde } from '../donnees/sauvegarde'
import { donner, envoyerFichier, saitEnvoyer } from '../partager'
import { useSynchro } from '../synchro/moteur'
import { Feuille, Icone, Ligne } from './Cadre'
import { Restaurer } from './Restaurer'

const quand = (t: number) => new Date(t).toLocaleString('fr-CH', { dateStyle: 'medium', timeStyle: 'short' })
type Props = { d: Donnees; dire: (x: string) => void; page?: string; enregistrer: (x: Ecriture) => Promise<void> }

export function Sauvegarde({ d, dire, enregistrer, page }: Props) {
  const etat = useSynchro()
  const fichier = useRef<HTMLInputElement>(null)
  const [copies, setCopies] = useState({ retour: false, ecartees: false })
  const [choix, choisir] = useState<File | 'retour' | null>(null)
  const [apercu, montrer] = useState<Apercu | null>(null)
  const [erreur, signaler] = useState('')
  useEffect(() => {
    let actif = true
    copiesDisponibles(d).then((x) => { if (actif) setCopies(x) }, () => {})
    return () => { actif = false }
  }, [d])
  useEffect(() => {
    if (!choix) return
    signaler('')
    const lire = (r: Resultat) => {
      if ('sauvegarde' in r) montrer(comparer(d, r.sauvegarde))
      else signaler('erreur' in r ? r.erreur : 'Fichier illisible.')
      choisir(null)
    }
    if (choix !== 'retour') return preparer({ type: 'lire', fichier: choix }, lire)
    let actif = true
    void copieAvantRestauration(d).catch(() => null).then((s) => {
      if (actif) lire(s ? { sauvegarde: s } : { erreur: 'Cette copie n’est plus disponible.' })
    })
    return () => { actif = false }
  }, [choix])
  if (apercu && proprietaireDe(apercu.vue) === proprietaireDe(d)) {
    return <Restaurer a={apercu} fermer={() => montrer(null)} enregistrer={enregistrer} dire={dire} />
  }
  if (page === 'json' || page === 'tableau' || page === 'ecartees') return <Exporter key={page} d={d} mode={page} />
  const plein = d.historique.length > 0 || !!d.programme || d.autres.length > 0
  return (
    <Feuille titre="Sauvegarde" bouton="Fermer" fermer="moi">
      <ul className="liste">
        {d.profil && <Ligne nom="Sauvegarder mes données" vers="moi/sauvegarde/json" />}
        {!choix && <Ligne nom="Restaurer" valeur="JSON" onClick={() => fichier.current?.click()} />}
        {plein && <Ligne nom="Exporter pour consulter" vers="moi/sauvegarde/tableau" />}
      </ul>
      <input ref={fichier} type="file" accept=".json,.gz,application/json,application/gzip" hidden aria-label="Fichier de sauvegarde" onChange={(e) => { choisir(e.target.files?.[0] ?? null); e.target.value = '' }} />
      {choix && <p role="status">Lecture de la sauvegarde…</p>}
      {erreur && <p role="alert" className="erreur">{erreur}</p>}
      <p className="petit-texte">Le fichier JSON ou JSON.gz permet de restaurer tes données. Limite de 64 Mo après décompression. Un tableau Excel ne se restaure pas.</p>
      {d.encours && <p className="attention">Ta séance en cours reste sur ce téléphone. Termine-la pour l’inclure dans ta sauvegarde.</p>}
      {etat.quoi === 'ajour' && <p className="sauve"><Icone n="fait" /><span>Dernière synchronisation du compte le {quand(etat.le)}. Les gênes et la séance en cours restent ici. Les mesures ne partent qu’avec ton accord.</span></p>}
      {(copies.retour || copies.ecartees) && (
        <ul className="liste">
          {copies.retour && !choix && <Ligne nom="Revoir la copie d’avant restauration" onClick={() => choisir('retour')} />}
          {copies.ecartees && <Ligne nom="Séances mises de côté" vers="moi/sauvegarde/ecartees" />}
        </ul>
      )}
    </Feuille>
  )
}

type Mode = 'json' | 'tableau' | 'ecartees'
const titres = { json: 'Sauvegarder', tableau: 'Exporter pour consulter', ecartees: 'Séances mises de côté' }

/** Calculer uniquement le format choisi. Le deuxième toucher peut ouvrir immédiatement
 * le partage natif, y compris sur les téléphones qui refusent les fichiers Excel. */
function Exporter({ d, mode }: { d: Donnees; mode: Mode }) {
  const [pret, setPret] = useState<{ vue: Donnees; fichier: File; envoi?: File }>()
  const [message, dire] = useState('')
  const [erreur, signaler] = useState('')
  useEffect(() => {
    let actif = true
    let annuler = () => {}
    dire('')
    signaler('')
    const date = new Date()
    const { historique, programme, autres, perso } = d
    const source = { historique, programme, autres, perso }
    const recevoir = (r: Resultat) => {
      if (!actif) return
      if (!('fichier' in r)) return signaler('erreur' in r ? r.erreur : 'Fichier indisponible.')
      const fichier = r.fichier
      if (mode !== 'tableau' || saitEnvoyer(fichier) || !navigator.canShare) {
        setPret({ vue: d, fichier, envoi: mode === 'tableau' && saitEnvoyer(fichier) ? fichier : undefined })
      } else {
        annuler = preparer({ type: 'csv', source, date }, (csv) => {
          const envoi = 'fichier' in csv && saitEnvoyer(csv.fichier) ? csv.fichier : undefined
          setPret({ vue: d, fichier, envoi })
        })
      }
    }
    if (mode === 'ecartees') {
      void lireEcartees(d).then((l) => recevoir({ fichier: fichierBrut(l) })).catch(() => recevoir({ erreur: 'Lecture impossible.' }))
    } else {
      annuler = preparer(mode === 'json' ? { type: 'json', sauvegarde: creerSauvegarde(d, date) } : { type: 'xlsx', source, date }, recevoir)
    }
    return () => { actif = false; annuler() }
  }, [d, mode])
  const ok = pret?.vue === d ? pret : undefined
  const suite = (r: ReturnType<typeof donner>) => {
    void r.then((x) => dire(x === 'telecharge' ? 'Téléchargement lancé.' : x && 'Partage terminé.'), () => signaler('Envoi impossible. Réessaie.'))
  }
  return (
    <Feuille titre={titres[mode]} bouton="Fermer" fermer="moi/sauvegarde"
      pied={ok && <button className="principal" onClick={() => suite(donner(ok.fichier))}>{mode === 'json' ? 'Garder la sauvegarde' : mode === 'tableau' ? 'Garder le fichier Excel' : 'Garder le fichier brut'}</button>}>
      {mode === 'json' ? (
        <>
          <p>Retrouve ton profil, tes programmes, tes séances terminées, tes achats et tes trophées dans l’app.</p>
          <p className="attention">Ce fichier contient aussi tes pesées, tes mesures, tes notes et tes gênes. Garde-le dans un endroit privé.</p>
          <p className="petit-texte">Le compte, les préférences de séance et la séance en cours restent hors du fichier. Les gros fichiers sont compressés en .gz.</p>
        </>
      ) : mode === 'tableau' ? (
        <p>Ce tableau sert à lire tes séances et tes notes. Il ne contient ni tes pesées ni tes gênes et ne permet pas de restaurer l’app.</p>
      ) : <p>Ces séances illisibles restent ici. Cette copie brute est privée et ne peut pas être restaurée directement.</p>}
      {!ok && !erreur && <p role="status">Préparation du fichier…</p>}
      {ok && <p className="petit-texte">{ok.fichier.name}</p>}
      {ok?.envoi && <button className="secondaire" onClick={() => suite(envoyerFichier(ok.envoi!, ok.fichier))}><Icone n="partager" />Envoyer mes séances ({ok.envoi === ok.fichier ? 'Excel' : 'CSV'})</button>}
      {message && <p role="status">{message}</p>}
      {erreur && <p role="alert" className="erreur">{erreur}</p>}
    </Feuille>
  )
}
