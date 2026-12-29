/**
 * Un exercice de la séance, avec tous ses réglages sur un seul écran. Un superset aussi : ses exercices sont en haut, les tours et le repos leur sont communs.
 * Rien à ouvrir, et rien à faire défiler en 385 × 752. Chaque réglage est gardé dès qu'on le touche ; « Valider » ferme.
 */
import { signaler } from '../coche'
import { poidsPropose, proposer } from '../donnees/coach'
import { estCree, nomDOrigine, pasPoids, precisionsDe, unOuDeux, type Cree, type Exercice, type Perso } from '../donnees/exercices'
import { geneDe } from '../donnees/genes'
import { texteKg } from '../donnees/hyrox'
import { changerLigne, coteDe, ECHAUFFEMENTS, enchainer, enleverLigne, LIMITES, reglable, SAUTS, texteQuantite, texteRepos, type Ligne, type Seance } from '../donnees/programme'
import { BAISSES, chauffes, ecart, ENTRE, PARTS_CHAUFFE, poidsDesBaisses, texteCote, texteNombre } from '../donnees/seance'
import { remplacerPar, retour } from '../navigation'
import { aUnApercu, VoirDessin } from './Apercu'
import { Compteur, Ecran, Icone } from './Cadre'
import { Dessin } from './Dessin'
import { ChoixPartie } from './Exercices'
import type { Contexte } from './Programme'
import { Nombre, PAS_KG } from './Seance'
import { majuscule } from './Semaine'

const arrondi = (x: number) => Math.round(x * 100) / 100

/** Un seul poids, ou un dans chaque main. */
const Fois = ({ deux, changer }: { deux?: boolean; changer: (x: true | undefined) => void }) => <button type="button" className="fois" aria-pressed={!!deux} aria-label="Un poids dans chaque main" onClick={() => changer(deux ? undefined : true)}>{deux ? 2 : 1}&nbsp;×</button>
/** Ce que donne le premier « + » quand aucun poids n'est connu. */
const departDe = (e: Pick<Exercice, 'maison'>) => (e.maison?.[0]?.[0] === 'barre' ? 20 : 5)
/** Le poids de la prochaine séance. Vidé, l'app propose à nouveau le sien. */
export function PoidsPrevu({ e, valeur, changer, deux, changerDeux }: { e: Pick<Exercice, 'maison'>; valeur: number | null; changer: (x: Ligne['poids']) => void; deux?: boolean; changerDeux?: (x: true | undefined) => void }) {
  return <Nombre rang plus={changerDeux && <Fois deux={deux} changer={changerDeux} />} nom="Poids" unite="kg" valeur={valeur} pas={PAS_KG} max={1000} vide depart={departDe(e)} changer={(kg) => changer(kg ? { kg, le: Date.now() } : undefined)} />
}

/** Un exercice créé avant : on peut dire plus tard quelle partie il travaille. */
function SaPartie({ e, perso, changer }: { e: Exercice; perso: Perso[]; changer: (l: Perso[]) => Promise<void> }) {
  if (!e.perso || !precisionsDe(e.muscles[0]).length) return null
  const poser = (x: Cree, precis?: Cree['precis']): Cree => { const { precis: _, ...reste } = x; return precis ? { ...reste, precis } : reste }
  return <div className="groupe"><ChoixPartie muscle={e.muscles[0]} partie={e.precis[0]} changer={(precis) => { changer(perso.map((x) => (x.id === e.id && estCree(x) ? poser(x, precis) : x))).catch(() => {}) }} /></div>
}

/**
 * Le poids de chaque série, sur deux colonnes. Changer la première change toutes les autres, qui gardent leur écart avec elle ;
 * changer une autre ne change qu'elle. Quand on progresse, elles montent donc ensemble.
 */
function PoidsDesSeries({ l, e, kg, mot, poser }: { l: Ligne; e: Exercice; kg: number | null; mot: string; poser: (x: Partial<Ligne>) => void }) {
  const series = Array.from({ length: l.series }, (_, k) => k)
  const regler = (k: number, v: number | null) => {
    if (k === 0 || kg === null) return poser({ poids: v ? { kg: v, le: Date.now() } : undefined })
    if (v === null) return
    const ecarts = series.map((i) => (i === k ? arrondi(v - kg) : ecart(l, i)))
    poser({ ecarts: ecarts.some((x) => x !== 0) ? ecarts : undefined })
  }
  // « 102,5 kg » prend plus de place que « 40 kg »
  const signes = kg === null ? 0 : Math.max(...series.map((k) => texteNombre(Math.max(0, arrondi(kg + ecart(l, k)))).length))
  return (
    <div className={`poids-series ${signes > 4 ? 'tres-long' : signes > 3 ? 'long' : ''}`}>
      {series.map((k) => <Nombre key={k} rang nom={`Poids, ${mot} ${k + 1}`} court={String(k + 1)} unite="kg" vide={k === 0} valeur={kg === null ? null : Math.max(0, arrondi(kg + ecart(l, k)))} pas={PAS_KG} max={1000} depart={departDe(e)} changer={(v) => regler(k, v)} />)}
    </div>
  )
}

export function UnExercice({ prog, cat, seance: s, ligne: l, changer, renommer, changerPerso, d, racine }: Contexte & { seance: Seance; ligne: Ligne }) {
  const e = cat.get(l.exercice)!, base = `${racine}/seance/${s.id}`, r = reglable(l, e)
  const t = Date.now(), conseil = proposer(l, e, d, t, cat), kg = poidsPropose(l, e, d, t, cat), gene = geneDe(e, d.genes)
  const poser = (x: Partial<Ligne>) => changer(changerLigne(prog, s.id, l.id, x))
  const groupe = l.groupe ? s.exercices.filter((x) => x.groupe === l.groupe) : [l], lies = groupe.length > 1
  const valider = () => {
    // la coche verte est pour l'écran de la séance : il doit être là quand on la demande
    addEventListener('hashchange', () => setTimeout(signaler, 60), { once: true })
    retour(base)
  }

  // répétitions, secondes ou mètres : chacun avance à son pas
  const u = e.unite, max = LIMITES.quantite[u], bas = u === 'rep' ? 1 : 5, pas = u === 'rep' ? 1 : u === 's' ? (l.max >= 120 ? 30 : 5) : l.max >= 200 ? 50 : 5
  const mot = u === 'rep' ? 'Répétitions' : u === 's' ? 'Durée' : 'Distance', q = (x: number) => texteQuantite(x, x, u)

  const n = l.echauffement ?? 0, b = l.drop?.baisses ?? 0, cote = coteDe(e), saut = l.saut ?? pasPoids(e), sauts = SAUTS as readonly number[]
  // la baisse part du poids de la dernière série, qui peut avoir le sien
  const depart = kg === null ? null : Math.max(0, arrondi(kg + ecart(l, l.series - 1)))
  const parts = PARTS_CHAUFFE.slice(0, n).map((x) => `${x.part * 100}\u00a0%`).join(', ')
  const texteChauffe = !n ? 'Aucun' : kg === null ? `${parts} du poids` : chauffes(n, kg, e).map((c, i) => `${texteNombre(c.poids!)}${i ? '' : '\u00a0kg'}\u00a0×\u00a0${c.nombre}`).join(', ')
  const texteDrop = !b ? 'Aucun' : depart ? `${poidsDesBaisses(depart, b).map(texteNombre).join(', puis ')}\u00a0kg` : 'Plus léger'
  // ce qui aide à choisir : montré tant qu'il reste de la place, le plus utile d'abord
  const aide = [
    conseil ? conseil.texte : gene ? `${gene.zones}\u00a0: ${gene.evite ? 'à éviter' : 'vas-y doucement'}.` : '',
    l.kg ? `Charge officielle\u00a0: ${texteKg(e.id, l.kg)}.` : '',
    n ? `Échauffement\u00a0: ${parts} du poids. Ne compte pas dans tes résultats.` : '',
    b ? 'Drop set\u00a0: 20\u00a0% de moins à chaque baisse, au demi-kilo, sans repos.' : '',
    e.consigne,
  ].filter(Boolean)

  return (
    <Ecran fixe classe="un-exercice" titre={lies ? 'Superset' : e.nom} retour={base} nomme={{ nom: e.nom, origine: nomDOrigine(e.id), changer: (x) => renommer(e.id, x) }}
      logo={aUnApercu(e.id) && <VoirDessin e={e} vers={`${racine}/ligne/${s.id}/${l.id}/apercu`} />}
      pied={<button className="principal" onClick={valider}><Icone n="fait" />Valider</button>}>
      {lies && (
        <div className="onglets" role="group" aria-label="Exercices du superset">
          {groupe.map((x) => <button type="button" key={x.id} aria-pressed={x.id === l.id} onClick={() => remplacerPar(`${racine}/ligne/${s.id}/${x.id}`)}>{groupe.length < LIMITES.superset && <Dessin id={x.exercice} />}<span>{cat.get(x.exercice)!.nom}</span></button>)}
          {groupe.length < LIMITES.superset && <a className="secondaire" href={`#/${racine}/superset/${s.id}/${l.id}`} aria-label="Ajouter au superset"><Icone n="plus" /></a>}
        </div>
      )}
      <div className="groupe series">
        <Compteur nom={lies ? 'Tours' : 'Séries'} classe="tete" texte={String(l.series)} valeur={l.series} min={1} max={LIMITES.series} pas={1} changer={(series) => poser({ series })} plus={r && <>
          {r.charge && unOuDeux(e) && <Fois deux={l.deux} changer={(deux) => poser({ deux })} />}
          <button type="button" className="fois" aria-pressed={!!l.cote} aria-label={`Compter ${texteCote(cote)}`} onClick={() => poser({ cote: l.cote ? undefined : cote })}>{majuscule(texteCote(cote))}</button>
        </>} />
        {r?.charge ? <PoidsDesSeries l={l} e={e} kg={kg} mot={lies ? 'tour' : 'série'} poser={poser} />
          : e.charge && <PoidsPrevu e={e} valeur={kg} changer={(poids) => poser({ poids })} deux={l.deux} changerDeux={unOuDeux(e) && !l.kg ? (deux) => poser({ deux }) : undefined} />}
        {r?.charge && <Compteur nom="Échauffement" detail={texteChauffe} texte={String(n)} valeur={n} min={0} max={ECHAUFFEMENTS} pas={1} changer={(x) => poser({ echauffement: x || undefined })} />}
        {r?.charge && <Compteur nom="Drop set" detail={texteDrop} texte={String(b)} valeur={b} min={0} max={BAISSES} pas={1} changer={(x) => poser({ drop: x ? { ...l.drop, baisses: x as 1 | 2 } : undefined })}
          plus={b > 0 && l.series > 1 && <button type="button" className="fois" aria-pressed={!!l.drop!.chaque} aria-label={`Drop set après chaque ${lies ? 'tour' : 'série'}`} onClick={() => poser({ drop: { baisses: b as 1 | 2, ...(!l.drop!.chaque && { chaque: true as const }) } })}>{l.drop!.chaque ? 'À chaque' : 'À la fin'}</button>} />}
      </div>
      <div className="groupe cases-reglage">
        <Compteur nom={`${mot}, min`} texte={q(l.min)} valeur={l.min} min={bas} max={max} pas={pas} changer={(min) => poser({ min, max: Math.max(min, l.max) })} />
        <Compteur nom={`${mot}, max`} texte={q(l.max)} valeur={l.max} min={bas} max={max} pas={pas} changer={(x) => poser({ max: x, min: Math.min(x, l.min) })} />
        <Compteur nom={lies ? 'Repos du tour' : 'Repos'} classe={r?.charge ? '' : 'large'} texte={texteRepos(l.repos)} valeur={l.repos} min={0} max={LIMITES.repos} pas={15} changer={(repos) => poser({ repos })} />
        {r?.charge && <Compteur nom="Quand tu progresses" texte={`+${texteNombre(saut)}\u00a0kg`} valeur={sauts.indexOf(saut)} min={0} max={sauts.length - 1} pas={1} changer={(i) => poser({ saut: sauts[i] === pasPoids(e) ? undefined : sauts[i] })} />}
        {lies && <Compteur nom={'Entre les exercices, en\u00a0Guidé'} classe="large" texte={texteRepos(l.entre ?? ENTRE.depart)} valeur={l.entre ?? ENTRE.depart} min={ENTRE.min} max={ENTRE.max} pas={ENTRE.pas} changer={(entre) => poser({ entre })} />}
      </div>
      <SaPartie e={e} perso={d.perso} changer={changerPerso} />
      <div className="outils">
        {lies ? <button type="button" className="secondaire" onClick={() => { changer(enchainer(prog, s.id, l.id, []), 'Exercices séparés.'); retour(base) }}><Icone n="lien" />Séparer</button>
          : <a className="secondaire" href={`#/${racine}/superset/${s.id}/${l.id}`}><Icone n="lien" />Superset</a>}
        <a className="secondaire" href={`#/${racine}/remplacer/${s.id}/${l.id}`}><Icone n="echange" />Remplacer</a>
        <button type="button" className="secondaire danger" onClick={() => { changer(enleverLigne(prog, s.id, l.id), `${e.nom} enlevé.`); retour(base) }}><Icone n="poubelle" />Enlever</button>
      </div>
      <div className="aide">{aide.map((x) => <p key={x}>{x}</p>)}</div>
    </Ecran>
  )
}
