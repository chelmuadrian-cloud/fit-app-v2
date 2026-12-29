import { useEffect, useState } from 'react'
import type { Donnees } from '../donnees/base'
import { creerSauvegarde, nomFichier } from '../donnees/sauvegarde'
import { enUnTableau, nomTableau, tableaux } from '../donnees/tableaux'
import { classeur, csv, EXCEL } from '../excel'
import { donner, envoyerFichier, saitEnvoyer } from '../partager'
import { useSynchro } from '../synchro/moteur'
import { Feuille, Icone, Ligne } from './Cadre'

export const fichierJson = (d: Donnees, t = new Date()) => new File([JSON.stringify(creerSauvegarde(d, t), null, 2)], nomFichier(t), { type: 'application/json' })
/** Le mot juste selon ce qui s'est passé. '' : la personne a changé d'avis, rien à dire. */
export const direFichier = (r: '' | 'partage' | 'telecharge', f: File) => (r === 'telecharge' ? `Fichier créé : ${f.name}` : r && 'C’est parti.')

const quand = (t: number) => { const d = new Date(t), h = d.toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' }); return `${d.toDateString() === new Date().toDateString() ? 'aujourd’hui' : `le ${d.toLocaleDateString('fr-CH', { day: 'numeric', month: 'long' })}`} à ${h}` }

/** Garder ses séances ailleurs que dans l'app, et les remettre. Les fichiers se préparent à l'ouverture : le menu du téléphone s'ouvre ainsi dès le toucher. */
export function Sauvegarde({ d, dire, restaurer }: { d: Donnees; dire: (x: string) => void; restaurer: () => void }) {
  const etat = useSynchro(), [pret, setPret] = useState<{ excel: File; envoi: File } | null>(null)
  const plein = d.historique.length > 0 || !!d.programme || d.autres.length > 0
  useEffect(() => {
    if (!plein) return
    let la = true
    const t = new Date()
    void classeur(tableaux(d, t.getTime()), t).then((x) => {
      const excel = new File([x], nomTableau(t, 'xlsx'), { type: EXCEL })
      // Android n'envoie pas un fichier Excel depuis une app web ; un CSV, oui, et Excel l'ouvre aussi
      if (la) setPret({ excel, envoi: saitEnvoyer(excel) ? excel : new File([csv(enUnTableau(d))], nomTableau(t, 'csv'), { type: 'text/csv' }) })
    })
    return () => { la = false }
  }, [d, plein])
  const dit = (r: ReturnType<typeof donner>, f: File) => void r.then((x) => { const m = direFichier(x, f); if (m) dire(m) })
  const parCsv = pret && pret.envoi !== pret.excel && saitEnvoyer(pret.envoi)
  return (
    <Feuille titre="Sauvegarde" bouton="Fermer" fermer="moi" pied={plein && <button type="button" className="principal" disabled={!pret} onClick={() => dit(envoyerFichier(pret!.envoi, pret!.excel), pret!.excel)}><Icone n="partager" />Envoyer mes séances</button>}>
      {etat.quoi === 'ajour' && <p className="sauve"><Icone n="fait" /><span>Ton compte a tout, {quand(etat.le)}. Un fichier est un plus.</span></p>}
      {plein && <p>« Envoyer » prépare un fichier {parCsv ? 'CSV, qui s’ouvre dans Excel' : 'Excel'} : choisis Mail, ou une autre app.</p>}
      <ul className="liste">
        {plein && <Ligne nom="Télécharger pour lire" valeur="Excel" onClick={() => { if (pret) dit(donner(pret.excel), pret.excel) }} />}
        {d.profil && <Ligne nom="Télécharger pour restaurer" valeur="JSON" onClick={() => { const f = fichierJson(d); dit(donner(f), f) }} />}
        <Ligne nom="Restaurer" onClick={restaurer} />
      </ul>
      {plein && <p className="petit-texte">Pour retrouver tes données dans l’app, il faut le fichier JSON. Celui pour lire n’a ni tes pesées, ni tes gênes.</p>}
    </Feuille>
  )
}
