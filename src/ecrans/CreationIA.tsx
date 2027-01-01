import { useRef, useState } from 'react'
import { tousLesProgrammes, type Donnees } from '../donnees/base'
import { catalogueIA, correctionIA, dureeIA, lieuIA, lireReponseIA, nomIA, promptIA } from '../donnees/creation-ia'
import type { Catalogue } from '../donnees/exercices'
import { NIVEAUX, OBJECTIFS, type Profil } from '../donnees/profil'
import { changerLigne, LIMITES, texteLigne, texteRepos, type Programme } from '../donnees/programme'
import { aller, retour } from '../navigation'
import { Case, Compteur, Ecran, Icone, Nom } from './Cadre'
import { CopierIA } from './CopierIA'
import { Dessin } from './Dessin'
import { Nombre } from './Nombre'
import { ParametresIA } from './ParametresIA'

const RACINE = 'programme/nouveau/ia'
const PROMPT = `${RACINE}/prompt`
type Props = {
  d: Donnees
  profil: Profil
  cat: Catalogue
  nomVoulu: string
  etape?: string
  enregistrerProfil: (p: Profil) => Promise<void>
  importer: (p: Programme) => Promise<void>
}

export function CreationIA({ d, profil, cat, nomVoulu, etape, enregistrerProfil, importer }: Props) {
  const [info, montrerInfo] = useState(false)
  const [texte, ecrire] = useState('')
  const [erreur, signaler] = useState('')
  const [projet, modifier] = useState<Programme | null>(null)
  const [confirme, confirmer] = useState<Programme | null>(null)
  const [enregistrement, attendre] = useState(false)
  const [echec, afficherEchec] = useState(false)
  const zone = useRef<HTMLTextAreaElement>(null)
  const probleme = useRef<HTMLDivElement>(null)
  const tous = tousLesProgrammes(d)
  const choix = catalogueIA(profil, cat, d.genes)
  const plein = tous.length >= LIMITES.programmes
  const existe = (nom: string) => tous.some((p) => p.nom.trim().toLowerCase() === nom.trim().toLowerCase())

  function verifier() {
    if (!projet) {
      const lu = lireReponseIA(texte, profil, choix, d.preferences)
      if ('erreur' in lu) {
        signaler(lu.erreur)
        requestAnimationFrame(() => probleme.current?.scrollIntoView({ block: 'nearest' }))
        return
      }
      const base = nomVoulu || lu.programme.nom
      let nom = base
      for (let i = 2; existe(nom); i++) nom = `${base.slice(0, 37).trimEnd()} ${i}`
      modifier({ ...lu.programme, nom })
    }
    aller(`${RACINE}/apercu`)
  }

  if (plein && !enregistrement) return <Ecran titre="Créer avec une IA" retour="programme">
    <p>Tu as atteint la limite de {LIMITES.programmes} programmes.</p>
  </Ecran>

  if (etape !== 'prompt' && etape !== 'apercu') return <ParametresIA profil={profil} reponse={!!texte.trim()} valider={async (p, modifie) => {
    if (modifie) {
      await enregistrerProfil(p)
      changerTexte('')
    }
    if (location.hash === '#/' + RACINE) aller(PROMPT)
  }} />

  if (etape === 'apercu' && projet) {
    const nom = projet.nom.trim()
    const durees = projet.seances.map((s) => dureeIA(s, profil.duree, cat, d.preferences))
    const longue = durees.findIndex((x) => x.refus)
    const ecart = longue < 0 && durees.some((x) => x.confirmer)
    const souci = !nomIA(nom) ? 'Donne un nom au programme.' : existe(nom) ? 'Ce nom existe déjà. Choisis un autre nom.'
      : longue >= 0 ? `Séance ${longue + 1} trop longue. Ramène-la à ${2 * profil.duree} min au maximum.` : ''
    const bloque = enregistrement || !!souci || plein || (ecart && confirme !== projet)
    const creer = async () => {
      if (bloque) return
      attendre(true)
      try { await importer({ ...projet, nom }) }
      catch { attendre(false); afficherEchec(true) }
    }
    return <Ecran key="apercu" fixe titre="Aperçu" retour={PROMPT} classe="outil-ia" action={<small className="ia-beta">Bêta</small>}
      pied={<>
        {!enregistrement && (souci || echec) && <p className="erreur" role="alert">{souci || 'Création impossible. Réessaie.'}</p>}
        {ecart && <button type="button" role="checkbox" aria-checked={confirme === projet} className="ligne accord" onClick={() => confirmer(confirme === projet ? null : projet)}>
          <Case oui={confirme === projet} /><span className="nom-ligne">J’accepte l’écart avec mes {profil.duree} min</span>
        </button>}
        <button className="principal" disabled={bloque} onClick={creer}>{enregistrement ? 'Création…' : 'Créer ce programme'}</button>
      </>}>
      <div className="ia-flux defile">
        <div className="ia-nom">
          <label htmlFor="nom-projet">Nom du programme</label>
          <Nom id="nom-projet" libelle="Nom du programme" valeur={projet.nom} changer={(nom) => modifier({ ...projet, nom })} />
        </div>
        <p className="petit-texte">{tous.length > 0 ? 'Ajout dans « Mes programmes ». Ta sélection reste inchangée.' : 'Ce sera ton premier programme.'} Tu choisiras ensuite les jours et les charges.</p>
        <p className="ia-indice">Touche un exercice pour l’ajuster.</p>
        {projet.seances.map((s, i) => {
          const duree = durees[i].estimee
          return <section key={s.id} className="ia-seance">
            <h2>{s.nom} <span>≈ {duree} min</span></h2>
            {(durees[i].confirmer || duree > profil.duree + 5) && <p className="petit-texte">{duree > profil.duree ? 'Au-delà de' : 'En dessous de'} ton objectif de {profil.duree} min.</p>}
            <div className="groupe">
              {s.exercices.map((l) => {
                const e = cat.get(l.exercice)!
                const changer = (x: Parameters<typeof changerLigne>[3]) => modifier(changerLigne(projet, s.id, l.id, x))
                return <details key={l.id}>
                  <summary className="ligne">
                    <Dessin id={e.id} taille="petit" />
                    <span className="deux-lignes"><b>{e.nom}</b><small>{texteLigne(l, e)}{!l.repos && ', sans repos'}</small></span>
                    <Icone n="bas" />
                  </summary>
                  <Compteur nom="Séries" texte={String(l.series)} valeur={l.series} min={1} max={LIMITES.series} pas={1} changer={(series) => changer({ series })} />
                  <Nombre rang nom={e.unite === 's' ? 'Secondes' : 'Répétitions'} unite="" valeur={l.max} min={1} max={LIMITES.quantite[e.unite]} pas={1}
                    changer={(v) => { if (v !== null && Number.isInteger(v)) changer({ min: v, max: v }) }} />
                  <Compteur nom="Repos" texte={texteRepos(l.repos)} valeur={l.repos} min={0} max={LIMITES.repos} pas={15} changer={(repos) => changer({ repos })} />
                </details>
              })}
            </div>
          </section>
        })}
      </div>
    </Ecran>
  }

  function changerTexte(valeur: string) {
    ecrire(valeur)
    signaler('')
    modifier(null)
    afficherEchec(false)
  }
  return <Ecran key="preparer" fixe titre="Créer avec une IA" retour={RACINE} classe="outil-ia"
    action={<button className="ia-info" aria-label="À propos de la bêta" aria-expanded={info} onClick={() => montrerInfo(!info)}><span className="ia-beta">Bêta</span><Icone n="info" /></button>}
    pied={choix.size > 0 && <button className="principal" disabled={!texte.trim() || !!erreur} onClick={verifier}>Voir le programme<Icone n="droite" /></button>}>
    <div className="ia-flux defile">
      {info && <p className="precision-exo">Fit App ne transmet rien automatiquement. Si l’IA affiche une erreur avant de répondre, colle le prompt dans une nouvelle conversation. Vérifie le résultat avant de créer ton programme.</p>}
      {!choix.size ? <p>Il ne reste aucun exercice compatible. Vérifie ton matériel dans ton profil.</p> : <>
        <section className="carte">
          <h2><span>1</span>Demande ton programme</h2>
          <button className="ia-modifier" aria-label="Modifier les réglages" onClick={() => retour(RACINE)}>
            <span className="ia-profil">
              <b>{OBJECTIFS[profil.objectif].nom} · {profil.jours} séances de {profil.duree} min</b>
              <small>{NIVEAUX[profil.niveau].nom} · {lieuIA(profil)}</small>
            </span>
            <span className="rond"><Icone n="crayon" /></span>
          </button>
          <p>Colle le prompt dans l’IA de ton choix. Il contient {choix.size === 1 ? 'un exercice compatible' : `${choix.size} exercices compatibles`}.</p>
          <CopierIA texte={promptIA(profil, choix, d.preferences)} />
        </section>
        <section className="carte">
          <div className="ia-etape">
            <h2><span>2</span>Colle sa réponse</h2>
            {texte && <button type="button" className="texte-lien" onClick={() => { changerTexte(''); zone.current?.focus() }}>Effacer</button>}
          </div>
          <textarea ref={zone} aria-label="Réponse de l’IA" rows={4} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off"
            placeholder="Colle ici le bloc complet fourni par l’IA." value={texte} onChange={(x) => changerTexte(x.target.value)} />
          {erreur && <div className="ia-erreur" ref={probleme}>
            <p role="alert" className="erreur">{erreur}</p>
            <p>Envoie cette demande à la même IA, puis remplace la réponse ci-dessus.</p>
            <CopierIA correction texte={correctionIA(erreur)} />
          </div>}
        </section>
        {!erreur && <p className="petit-texte">Tu pourras vérifier et ajuster les séances avant de créer un nouveau programme.</p>}
      </>}
    </div>
  </Ecran>
}
