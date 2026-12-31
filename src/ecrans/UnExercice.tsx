/** Réglages courants et panneaux adressables. Les changements sont enregistrés immédiatement. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { signaler } from '../coche'
import { arrondi, chargesPossibles, maximumInitial, poidsProgramme, poidsSerie, POIDS_MAX } from '../donnees/charges'
import { proposer } from '../donnees/coach'
import { estCree, MUSCLES, nomDOrigine, pasPoids, precisionsDe, unOuDeux, type Cree, type Exercice, type Perso } from '../donnees/exercices'
import { geneDe } from '../donnees/genes'
import { texteKg } from '../donnees/hyrox'
import { changerLigne, coteDe, ECHAUFFEMENTS, enchainer, enleverLigne, LIMITES, reglable, SAUTS, texteQuantite, texteRepos, type Ligne, type Seance } from '../donnees/programme'
import { BAISSES, chauffes, ecart, ENTRE, PARTS_CHAUFFE, poidsDesBaisses, texteCote, texteKilos, texteNombre } from '../donnees/seance'
import { objectifsRep, reglerReps } from '../donnees/repetitions'
import { provenance, remplacerPar, retour } from '../navigation'
import { aUnApercu, ChoixExercice } from './Apercu'
import { Case, Compteur, Ecran, Feuille, Icone, Ligne as Lien, Rond, Segments } from './Cadre'
import { Dessin } from './Dessin'
import { ChoixPartie } from './Exercices'
import type { Contexte } from './Programme'
import { Nombre, PAS_KG } from './Nombre'
import { majuscule } from './Semaine'


/** Un exercice créé avant : on peut dire plus tard quelle partie il travaille. */
function SaPartie({ e, perso, changer }: { e: Exercice; perso: Perso[]; changer: (l: Perso[]) => Promise<void> }) {
  if (!e.perso || !precisionsDe(e.muscles[0]).length) return null
  const poser = (x: Cree, precis?: Cree['precis']): Cree => { const { precis: _, ...reste } = x; return precis ? { ...reste, precis } : reste }
  return <div className="groupe"><ChoixPartie muscle={e.muscles[0]} partie={e.precis[0]} changer={(precis) => { changer(perso.map((x) => (x.id === e.id && estCree(x) ? poser(x, precis) : x))).catch(() => {}) }} /></div>
}

/**
 * Le poids de chaque série dans son propre cadre. Changer la première change toutes les autres, qui gardent leur écart avec elle ;
 * changer une autre ne change qu'elle. Quand on progresse, elles montent donc ensemble.
 */
function PoidsDesSeries({ l, kg, mot, poser }: { l: Ligne; kg: number | null; mot: string; poser: (x: Partial<Ligne>) => void }) {
  const series = Array.from({ length: l.series }, (_, k) => k)
  const regler = (k: number, v: number | null) => {
    if (k === 0 || kg === null) return poser({ poids: v ? { kg: v, le: Date.now() } : undefined })
    if (v === null) return
    const ecarts = series.map((i) => (i === k ? arrondi(v - kg) : ecart(l, i)))
    poser({ ecarts: ecarts.some((x) => x !== 0) ? ecarts : undefined })
  }
  return (
    <div className="groupe poids-series defile">
      {series.map((k) => <Nombre key={k} rang nom={`Poids, ${mot} ${k + 1}`} court={`${majuscule(mot)} ${k + 1}`} unite="kg" vide={k === 0} valeur={poidsSerie(l, k, kg)} pas={PAS_KG} max={k === 0 ? maximumInitial(l) : POIDS_MAX} changer={(v) => regler(k, v)} />)}
    </div>
  )
}

export function UnExercice({ page, prog, cat, seance: s, ligne: l, changer, renommer, changerPerso, d, racine }: Contexte & { seance: Seance; ligne: Ligne }) {
  const e = cat.get(l.exercice)!, base = `${racine}/seance/${s.id}`, r = reglable(l, e)
  const conseil = proposer(l, e, d, Date.now(), cat), kg = poidsProgramme(l, e.charge), gene = geneDe(e, d.genes)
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
  const depart = poidsSerie(l, l.series - 1, kg)
  const parts = PARTS_CHAUFFE.slice(0, n).map((x) => `${x.part * 100}\u00a0%`).join(', ')
  const texteChauffe = !n ? 'Aucun' : kg === null ? `${parts} du poids` : chauffes(n, kg, e).map((c, i) => `${texteNombre(c.poids!)}${i ? '' : '\u00a0kg'}\u00a0×\u00a0${c.nombre}`).join(', ')
  const texteDrop = !b ? 'Aucun' : depart ? `${poidsDesBaisses(depart, b).map(texteNombre).join(', puis ')}\u00a0kg` : 'Plus léger'
  // La fiche garde une seule indication. Les explications détaillées restent dans Options.
  const aide = [
    conseil ? conseil.texte : gene ? `${gene.zones}\u00a0: ${gene.evite ? 'à éviter' : 'vas-y doucement'}.` : '',
    l.kg ? `Charge officielle\u00a0: ${texteKg(e.id, l.kg)}.` : '',
    n ? `Échauffement\u00a0: ${parts} du poids. Ne compte pas dans tes résultats.` : '',
    b ? 'Drop set\u00a0: 20\u00a0% de moins à chaque baisse, au demi-kilo, sans repos.' : '',
    e.consigne,
  ].filter(Boolean)

  const variable = !!l.ecarts?.slice(0, l.series).some((x) => x !== 0)
  const indication = kg !== null && !chargesPossibles(l, kg) ? 'Vérifie les poids par série.'
    : gene || l.kg || conseil?.depart ? aide[0]
    : kg === null && conseil?.poids && !conseil.proposition ? `Dernière charge en séance · ${texteKilos(conseil.poids, l.deux)}`
    : d.profil?.niveau === 'debutant' && e.charge && kg === null ? 'Touche le tiret pour saisir ta charge de départ. Tu peux aussi la noter en séance.'
    : e.consigne || aide[0]
  const proposition = conseil?.proposition
  const suggestion = proposition && <div className="suggestion-exo">
    <span>{conseil.texte}{'poids' in proposition && variable && ' Écarts conservés.'}</span>
    <button type="button" onClick={() => {
      poser('poids' in proposition ? { poids: { kg: proposition.poids, le: Date.now() } } : reglerReps(proposition.repetitions))
    }}>
      Programmer {'poids' in proposition ? texteKilos(proposition.poids, l.deux) :
        `${proposition.repetitions.at(-1)} rép.${l.series === 1 ? '' : lies ? ' au dernier tour' : ' à la fin'}`}
    </button>
  </div>
  const transition = <Compteur nom={'Entre les exercices, en\u00a0Guidé'} classe="large" texte={texteRepos(l.entre ?? ENTRE.depart)} valeur={l.entre ?? ENTRE.depart} min={ENTRE.min} max={ENTRE.max} pas={ENTRE.pas} changer={(entre) => poser({ entre })} />
  const ici = `${racine}/ligne/${s.id}/${l.id}`, volet = page[4]
  const parMain = e.charge && unOuDeux(e) && !l.kg
  const options = !!(r || parMain || lies || (e.perso && precisionsDe(e.muscles[0]).length))
  const resume = [
    n && `${n} échauff.`, b && `${b} baisse${b > 1 ? 's' : ''}`, l.cote && texteCote(l.cote),
    l.deux && '2 poids', l.saut && `+${texteNombre(l.saut)} kg`,
  ].filter(Boolean)
  const detail = e.muscles.length ? e.muscles.map((m) => MUSCLES[m]).join(' · ') : 'Cardio'
  const poids = lies ? 'Poids par tour' : 'Poids par série'
  const parSerie = lies ? 'Répétitions par tour' : 'Répétitions par série'
  const retourDetail = volet === 'quantite' && provenance() === `${ici}/options` ? `${ici}/options` : ici
  const fin = <button type="button" className="principal" onClick={() => retour(retourDetail)}>Terminé</button>
  const sousPage = (titre: string, contenu: ReactNode) => (
    <Ecran key={titre} fixe classe="un-exercice detail-exercice" titre={titre} retour={retourDetail} pied={fin}>
      <b className="titre-mouvement">{e.nom}</b>
      {contenu}
    </Ecran>
  )
  if (volet === 'poids' && r?.charge) return sousPage(poids, <>
    <p className="precision-exo">La première charge décale les suivantes. Les autres se règlent séparément.{l.deux && ' Poids par main.'}</p>
    <PoidsDesSeries l={l} kg={kg} mot={lies ? 'tour' : 'série'} poser={poser} />
    <button className="secondaire" disabled={!variable} onClick={() => changer(changerLigne(prog, s.id, l.id, { ecarts: undefined }), 'Même poids partout.')}>Même poids partout</button>
  </>)
  if (volet === 'quantite' && u === 'rep') {
    const valeurs = objectifsRep(l)
    return sousPage(mot, <>
      <div className="groupe poids-series defile">
        {valeurs.map((valeur, i) => (
          <Nombre key={i} rang nom={`${lies ? 'Tour' : 'Série'} ${i + 1}`} valeur={valeur} unite="rép." min={1} max={max} pas={1} changer={(v) => {
            if (v !== null && Number.isInteger(v)) poser(reglerReps(valeurs.map((n, k) => i === k ? v : n)))
          }} />
        ))}
      </div>
      <button type="button" className="secondaire" disabled={!l.repetitions} onClick={() => poser(reglerReps([valeurs[0]]))}>Mettre {valeurs[0]} partout</button>
    </>)
  }
  if (volet === 'quantite') return sousPage(mot, <>
    <div className="groupe">
      <Compteur nom={`${mot}, min`} texte={q(l.min)} valeur={l.min} min={bas} max={max} pas={pas} changer={(min) => poser({ min, max: Math.max(min, l.max) })} />
      <Compteur nom={`${mot}, max`} texte={q(l.max)} valeur={l.max} min={bas} max={max} pas={pas} changer={(x) => poser({ max: x, min: Math.min(x, l.min) })} />
    </div>
    <p className="precision-exo">Choisis la même valeur pour le minimum et le maximum si tu veux un nombre fixe.</p>
  </>)
  if (volet === 'options' && (options || aide.length)) return sousPage('Options', <div className="options-exo defile">
    {r && l.series > 1 && <ul className="liste"><Lien nom={parSerie} vers={`${ici}/quantite`} valeur={l.repetitions ? 'Variables' : 'Identiques'} /></ul>}
    {r?.charge && <>
      <div className="groupe">
        <Compteur nom="Échauffement" texte={String(n)} valeur={n} min={0} max={ECHAUFFEMENTS} pas={1} changer={(x) => poser({ echauffement: x || undefined })} />
        {!!n && <p className="precision-exo">{texteChauffe} · Hors résultats</p>}
        <Compteur nom="Drop set" texte={String(b)} valeur={b} min={0} max={BAISSES} pas={1} changer={(x) => poser({ drop: x ? { ...l.drop, baisses: x as 1 | 2 } : undefined })} />
        {!!b && <p className="precision-exo">{texteDrop} · Sans repos</p>}
        {b > 0 && l.series > 1 && <Segments nom="Quand faire le drop set" valeur={l.drop!.chaque ? 'chaque' : 'fin'} choix={[['fin', 'À la fin'], ['chaque', lies ? 'À chaque tour' : 'À chaque série']]} choisir={(x) => poser({ drop: { baisses: b as 1 | 2, ...(x === 'chaque' && { chaque: true as const }) } })} />}
        <Compteur nom="Palier de poids" texte={`+${texteNombre(saut)}\u00a0kg`} valeur={sauts.indexOf(saut)} min={0} max={sauts.length - 1} pas={1} changer={(i) => poser({ saut: sauts[i] === pasPoids(e) ? undefined : sauts[i] })} />
      </div>
    </>}
    {(r || parMain) && <div className="groupe">
      {r && <button className="ligne" type="button" aria-pressed={!!l.cote} onClick={() => poser({ cote: l.cote ? undefined : cote })}><span className="nom-ligne">Compter {texteCote(cote)}</span><Case oui={!!l.cote} /></button>}
      {parMain && <button className="ligne" type="button" aria-pressed={!!l.deux} onClick={() => poser({ deux: l.deux ? undefined : true })}><span className="nom-ligne">Un poids dans chaque main</span><Case oui={!!l.deux} /></button>}
    </div>}
    {lies && <div className="groupe">{transition}</div>}
    <SaPartie e={e} perso={d.perso} changer={changerPerso} />
    {aide.map((x) => <p className="petit-texte" key={x}>{x}</p>)}
  </div>)
  if (volet === 'superset') return sousPage('Superset', <div className="options-exo defile">
    <p className="precision-exo">Enchaîne deux ou trois exercices. Ils partagent le nombre de tours et le repos de fin de tour.</p>
    {lies && <>
      <ul className="liste">{groupe.map((x) => <li key={x.id}><span className="ligne"><Dessin id={x.exercice} /><span>{cat.get(x.exercice)!.nom}</span></span></li>)}</ul>
      <div className="groupe">{transition}</div>
    </>}
    {groupe.length < LIMITES.superset && <button type="button" className="secondaire" onClick={() => remplacerPar(`${racine}/superset/${s.id}/${l.id}`)}><Icone n="plus" />{lies ? 'Ajouter un troisième' : 'Associer un exercice'}</button>}
    {lies && <button type="button" className="secondaire danger" onClick={() => { changer(enchainer(prog, s.id, l.id, []), 'Exercices séparés.'); retour(base) }}>Séparer</button>}
  </div>)

  const apercu = aUnApercu(e.id)
  return (
    <>
      <Ecran key="fiche" fixe classe="un-exercice fiche-exercice" titre={lies ? 'Superset' : 'Mon exercice'} retour={base}
        action={<Rond n="points" nom="Actions de l’exercice" vers={`${ici}/actions`} />}
        pied={<button className="principal" onClick={valider}><Icone n="fait" />Terminé</button>}>
        {lies && (
          <div className="onglets" role="group" aria-label="Exercices du superset">
            {groupe.map((x) => <button type="button" key={x.id} aria-pressed={x.id === l.id} onClick={() => remplacerPar(`${racine}/ligne/${s.id}/${x.id}`)}>{groupe.length < LIMITES.superset && <Dessin id={x.exercice} />}<span>{cat.get(x.exercice)!.nom}</span></button>)}
            {groupe.length < LIMITES.superset && <a className="secondaire" href={`#/${racine}/superset/${s.id}/${l.id}`} aria-label="Ajouter au superset"><Icone n="plus" /></a>}
          </div>
        )}
        <div className="identite-exo">
          <a className="fiche-mouvement" href={`#/${ici}/${apercu ? 'apercu' : 'actions'}`} aria-label={`${apercu ? 'Voir le mouvement' : 'Modifier'} : ${e.nom}`}>
            <Dessin id={e.id} /><span><b>{e.nom}</b><small>{detail}</small></span>
            {apercu && <Icone n="info" />}
          </a>
          <Rond n="crayon" nom="Modifier le nom de l’exercice" vers={`${ici}/nom`} />
        </div>
        <div className="groupe essentiels">
          <Compteur nom={lies ? 'Tours' : 'Séries'} texte={String(l.series)} valeur={l.series} min={1} max={LIMITES.series} pas={1} changer={(series) => poser({ series })} />
          {u === 'rep' && !l.repetitions
            ? <Nombre rang nom={mot} unite="" valeur={l.max} min={1} max={max} pas={1} changer={(v) => { if (v !== null && Number.isInteger(v)) poser(reglerReps([v])) }} />
            : <a className="quantite-exo" href={`#/${ici}/quantite`}><span>{mot}</span><b>{l.repetitions ? (l.series <= 3 ? l.repetitions.join(' · ') : lies ? 'Par tour' : 'Par série') : texteQuantite(l.min, l.max, u)}<Icone n="crayon" /></b></a>}
          {e.charge && <Nombre rang nom={l.deux ? 'Par main' : variable ? 'Poids initial' : 'Poids'} unite="kg" valeur={kg} pas={PAS_KG} max={maximumInitial(l)} vide changer={(kg) => poser({ poids: kg ? { kg, le: Date.now() } : undefined })} />}
          <Compteur nom={lies ? 'Repos du tour' : 'Repos'} texte={texteRepos(l.repos)} valeur={l.repos} min={0} max={LIMITES.repos} pas={15} changer={(repos) => poser({ repos })} />
        </div>
        {suggestion ?? <h2>Personnaliser</h2>}
        <ul className="liste perso-exo">
          {r?.charge && <Lien nom={poids} vers={`${ici}/poids`} tete={<Icone n="haltere" />} valeur={variable ? <strong>Variables</strong> : 'Identiques'} />}
          {(options || aide.length > 0) && <Lien nom="Options" vers={`${ici}/options`} tete={<Icone n="reglage" />} valeur={resume.length ? <strong>{resume.join(' · ')}</strong> : options ? 'Réglages' : 'Conseils'} />}
          <Lien nom="Superset" vers={`${ici}/superset`} tete={<Icone n="lien" />} valeur={lies ? `${groupe.length} exercices` : 'Associer'} />
        </ul>
        {indication && (!suggestion || indication !== conseil?.texte) && <div className="conseil-exo defile">{indication}</div>}
      </Ecran>
      {volet === 'actions' && <Feuille titre={e.nom} fermer={ici} bouton="Fermer">
        <ChoixExercice e={e} d={d} changerPerso={changerPerso} />
        <ul className="liste">
          <Lien nom="Renommer" tete={<span className="rond"><Icone n="crayon" /></span>} onClick={() => remplacerPar(`${ici}/nom`)} />
          <Lien nom="Remplacer" tete={<Icone n="echange" />} onClick={() => remplacerPar(`${racine}/remplacer/${s.id}/${l.id}`)} />
          <Lien nom="Enlever" tete={<Icone n="poubelle" />} ton="danger" onClick={() => { changer(enleverLigne(prog, s.id, l.id), `${e.nom} enlevé.`); retour(base) }} />
        </ul>
      </Feuille>}
      {volet === 'nom' && <Renommer e={e} ici={ici} renommer={renommer} />}
    </>
  )
}

function Renommer({ e, ici, renommer }: { e: Exercice; ici: string; renommer: Contexte['renommer'] }) {
  const [nom, setNom] = useState(e.nom)
  const champ = useRef<HTMLInputElement>(null)
  useEffect(() => { champ.current?.select() }, [])
  const origine = nomDOrigine(e.id)
  const garder = () => { if (nom.trim() || origine) { renommer(e.id, nom.trim()); retour(ici) } }
  return <Feuille titre="Renommer" bouton="Annuler" fermer={ici} pied={<button type="button" className="principal" disabled={!nom.trim() && !origine} onClick={garder}>Enregistrer</button>}>
    <input ref={champ} className="nom" aria-label="Nom de l’exercice" value={nom} placeholder={origine} maxLength={40} onChange={(x) => setNom(x.target.value)} onKeyDown={(x) => x.key === 'Enter' && garder()} />
    {origine && nom !== origine && <button type="button" className="secondaire" onClick={() => setNom(origine)}>Reprendre le nom d’origine</button>}
  </Feuille>
}
