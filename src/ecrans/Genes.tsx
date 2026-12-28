import type { Donnees, Ecriture } from '../donnees/base'
import { catalogue } from '../donnees/exercices'
import { aRedemander, changerGene, cleGene, concernes, encoreLa, geneDe, nomGene, PLACES, texteTouche, ZONES, type Gene, type Touche } from '../donnees/genes'
import { CORPS } from '../corps'
import { enArriere, retour } from '../navigation'
import { Ecran, Feuille, Icone, Ligne, Segments } from './Cadre'
import { tousLesProgrammes } from './Programme'

const PAGE = 'moi/genes'
const MOTS = { rien: 'Rien', gene: 'Gêne', evite: 'J’évite' } as const
type Mot = keyof typeof MOTS
const motDe = (g?: Gene): Mot => (!g ? 'rien' : g.evite ? 'evite' : 'gene')

/** Sous le nom d'un exercice qu'une gêne concerne. */
export const Marque = ({ t }: { t: Touche | null }) => t && <small className="marque"><Icone n="info" />{texteTouche(t)}</small>

/** Le corps vu de dos : la gauche de la personne est à gauche de l'écran. On touche une zone, on dit ce qu'il en est. */
export function Genes({ d, page, ecrire }: { d: Donnees; page: string[]; ecrire: (x: Ecriture) => void }) {
  const c = CORPS[d.profil?.personnage ?? 'homme'], l = d.genes
  const ou = PLACES.find((p) => cleGene(p) === page.join('/'))
  const de = (p: Pick<Gene, 'zone' | 'cote'>) => l.find((g) => cleGene(g) === cleGene(p))
  return (
    <>
      <Ecran titre="Gênes" retour={() => enArriere('moi/question/6')} classe="compact">
        <div className="corps-dos">
          <span aria-hidden="true">Gauche</span><b>Touche une zone</b><span aria-hidden="true">Droite</span>
          <div style={{ aspectRatio: `${c.taille[0]} / ${c.taille[1]}` }}>
            <img src={`${import.meta.env.BASE_URL}corps-${d.profil?.personnage ?? 'homme'}.webp`} alt="" width={c.taille[0]} height={c.taille[1]} />
            {PLACES.map((p) => {
              const k = cleGene(p) as keyof typeof c.zones, mot = motDe(de(p)), [x, y] = c.zones[k]
              return <a key={k} className={`zone ${mot}`} href={`#/${PAGE}/${k}`} style={{ left: `${x}%`, top: `${y}%` }} aria-label={`${nomGene(p)}\u00a0: ${MOTS[mot].toLowerCase()}`}><i>{mot === 'evite' ? <Icone n="croix" /> : mot === 'gene' ? '!' : ''}</i></a>
            })}
          </div>
        </div>
        {l.length > 0 && <ul className="liste">{PLACES.flatMap((p) => { const g = de(p); return g ? [<Ligne key={cleGene(g)} nom={nomGene(g)} valeur={MOTS[motDe(g)]} vers={`${PAGE}/${cleGene(g)}`} />] : [] })}</ul>}
        <p className="petit-texte">L’app ne connaît pas la cause et ne remplace pas un avis médical. Douleur forte, après un choc, ou toujours là après deux semaines : consulte. Tes gênes restent sur ce téléphone.</p>
      </Ecran>
      {ou && <UneZone key={cleGene(ou)} d={d} ou={ou} ecrire={ecrire} />}
    </>
  )
}

const AIDE: Record<Mot, string> = {
  rien: 'Rien à signaler ici.',
  gene: 'Tu fais ces exercices, avec 20\u00a0% de moins, sans monter tant que ça gêne.',
  evite: 'L’app te propose d’autres exercices. Rien n’est enlevé sans toi.',
}
function UneZone({ d, ou, ecrire }: { d: Donnees; ou: Pick<Gene, 'zone' | 'cote'>; ecrire: (x: Ecriture) => void }) {
  const z = ZONES[ou.zone], cat = catalogue(d.perso), cle = cleGene(ou)
  const g = d.genes.find((x) => cleGene(x) === cle), mot = motDe(g)
  const seule = [g ?? { ...ou, evite: false, le: 0 }]
  const miens = concernes(tousLesProgrammes(d), cat, seule), autres = [...cat.values()].filter((e) => geneDe(e, seule) && !miens.includes(e))
  const demande = aRedemander(d.genes, Date.now())
  const noms = (l: { nom: string }[]) => l.map((e) => e.nom).join(', ')
  return (
    <Feuille titre={nomGene(ou)} fermer={PAGE} pied={g && demande && cleGene(demande) === cle && (
      <div className="deux">
        <button className="secondaire" onClick={() => { ecrire({ genes: encoreLa(d.genes, ou) }); retour(PAGE) }}>Encore gêné</button>
        <button className="principal" onClick={() => { ecrire({ genes: changerGene(d.genes, ou, null, Date.now()) }); retour(PAGE) }}>C’est passé</button>
      </div>
    )}>
      {z.detail && <p className="petit-texte">{z.detail}.</p>}
      <Segments nom={nomGene(ou)} choix={(Object.keys(MOTS) as Mot[]).map((k) => [k, MOTS[k]] as const)} valeur={mot} choisir={(k) => ecrire({ genes: changerGene(d.genes, ou, k === 'rien' ? null : k === 'evite', Date.now()) })} />
      <p>{AIDE[mot]}</p>
      {mot !== 'rien' && <p className="petit-texte">Si la douleur est forte, augmente ou dure plus de deux semaines : consulte.</p>}
      <p><b>Dans tes programmes :</b> {miens.length ? noms(miens) : 'aucun exercice concerné'}.</p>
      {autres.length > 0 && <details className="groupe repli"><summary className="ligne"><span className="nom-ligne">Les autres exercices concernés</span><Icone n="bas" /></summary><div>{noms(autres)}.</div></details>}
    </Feuille>
  )
}
