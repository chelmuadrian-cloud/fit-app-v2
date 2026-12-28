"""Assemble la page de la maquette : places calculées, écrans « Ma salle » et « Mon sport »."""
import json, re, sys
sys.path.insert(0, '/tmp')
D = '/home/claude/carte/'; B = json.load(open(D + 'sortie/bulles.json')); P = {b['nom']: b for b in B['amis']}
h = open('/home/claude/salle-fribourg/page/index.html').read()
def R(a, b, n=1):
    global h
    assert h.count(a) == n, (h.count(a), a[:80]); h = h.replace(a, b)
def entre(a, b, neuf):
    global h
    i = h.index(a); j = h.index(b, i + len(a)); h = h[:i] + neuf + h[j:]
def ami(nom, reste): b = P[nom]; return "  { nom: '%s', x: %s, y: %s, cx: %s, cy: %s, %s },\n" % (nom, b['x'], b['y'], b['cx'], b['cy'], reste)
L = ''
L += ami('Eva', "image: 'eva', ton: '#ffa98f', f: 1, sport: 'basket', quand: 'ce soir', fini: 'Ce soir, 18 h 30', etoiles: 3, sur: 'basket',\n    exos: [['s:basket', 'Entraînement', '1 h 30'], ['s:basket', 'Match, samedi', '1 h 15'], ['s:course', 'Course, jeudi', '35 min']], prix: ['s50', 'w12']")
L += ami('Léa', "image: 'lea', ton: '#ff8a78', f: 1, quand: 'ce matin', fini: 'Ce matin, 7 h 42', etoiles: 4, sur: 'tapis de course',\n    exos: [['press', 'Presse à cuisses', '4 séries'], ['fente', 'Fentes', '3 séries'], ['tapis', 'Tapis de course', '25 min']], prix: ['s100', 'w26', 'a1', 'sq6']")
L += ami('Sam', "image: 'sam', ton: '#ff7a7e', quand: 'ce matin', fini: 'Ce matin, 8 h 05', etoiles: 3, sur: 'développé couché',\n    exos: [['tirh', 'Tirage horizontal', '4 séries'], ['mil', 'Développé militaire', '3 séries'], ['dc', 'Développé couché', '4 séries']], prix: ['s50', 'w12', 'dc1', 't10']")
L += ami('Zoé', "image: 'zoe', ton: '#8fe3dc', f: 1, sport: 'course', quand: 'ce matin', fini: 'Ce matin, 6 h 50', etoiles: 4, sur: 'course à pied',\n    exos: [['s:course', 'Footing, 8 km', '45 min'], ['s:course', 'Fractionné, vendredi', '40 min'], ['s:raquettes', 'Raquettes, dimanche', '2 h']], prix: ['s100', 'w26', 'a1']")
L += ami('Marc', "image: 'marc', ton: '#8fbcf2', sport: 'velo', quand: 'hier', fini: 'Hier, 14 h', etoiles: 4, sur: 'vélo',\n    exos: [['s:velo', 'Sortie, 72 km', '3 h'], ['s:velo', 'Sortie, mercredi', '1 h 30'], ['s:course', 'Course, lundi', '30 min']], prix: ['s100', 'w12', 'a1']")
L += ami('Inès', "image: 'ines', ton: '#5cd694', f: 1, dx: -6, quand: 'hier', fini: 'Hier, 18 h 30', etoiles: 3, sur: 'développé haltères',\n    exos: [['tirv', 'Tirage vertical', '4 séries'], ['dch', 'Développé haltères', '3 séries'], ['dc', 'Développé couché', '4 séries']], prix: ['s50', 'w12', 'p20', 'dc']")
L += ami('Malik', "image: 'malik', ton: '#ffd968', dx: 8, quand: 'hier', fini: 'Hier, 12 h 15', etoiles: 2, sur: 'vélo en salle',\n    exos: [['goblet', 'Goblet squat', '3 séries'], ['pompe4', 'Pompes', '3 séries'], ['velo', 'Vélo', '20 min']], prix: ['s10', 'w4', 'p20']")
L += ami('Anna', "image: 'anna', ton: '#ffb27a', f: 1, sport: 'raquettes', quand: 'hier', fini: 'Hier, 9 h 15', etoiles: 2, sur: 'raquettes',\n    exos: [['s:raquettes', 'Sortie, 9 km', '3 h 15'], ['s:raquettes', 'Sortie, 20 décembre', '2 h 30']], prix: ['s10', 'w4']")
L += ami('Théo', "image: 'theo', ton: '#b99cff', sport: 'basket', quand: 'vendredi', fini: 'Vendredi, 19 h', etoiles: 5, sur: 'basket',\n    exos: [['s:basket', 'Entraînement', '1 h 30'], ['s:basket', 'Match, mercredi', '1 h 20'], ['s:basket', 'Entraînement, lundi', '1 h 30']], prix: ['s100', 'w26', 'a1']")
L += ami('Nora', "image: 'nora', ton: '#b0a5ff', f: 1, quand: 'samedi', fini: 'Samedi, 17 h 50', etoiles: 5, sur: 'tirage horizontal',\n    exos: [['sdt', 'Soulevé de terre', '4 séries'], ['trac', 'Tractions', '4 séries'], ['tirh', 'Tirage horizontal', '3 séries']], prix: ['s100', 'st', 'sq', 't10']")
L += ami('Luca', "image: 'luca', ton: '#ff9c9f', sport: 'foot', quand: 'samedi', fini: 'Samedi, 15 h', etoiles: 3, sur: 'foot',\n    exos: [['s:foot', 'Match', '1 h 30'], ['s:foot', 'Entraînement, mardi', '1 h 30']], prix: ['s50', 'w12']")
L += ami('Tim', "image: 'tim', ton: '#ffe07a', sport: 'unihockey', quand: 'jeudi', fini: 'Jeudi, 20 h', etoiles: 2, sur: 'unihockey',\n    exos: [['s:unihockey', 'Entraînement', '1 h 45'], ['s:unihockey', 'Tournoi, 21 décembre', '3 h']], prix: ['s10', 'w4']")
L += ami('Maya', "image: 'maya', ton: '#f5b5c1', f: 1, repos: 9, dx: 22, quand: '9 jours', fini: 'Dernière séance, 19 décembre', etoiles: 2, sur: 'canapé',\n    exos: [['hip', 'Hip thrust', '4 séries'], ['fente', 'Fentes', '3 séries'], ['escalier', 'Escalier', '15 min']], prix: ['s10', 'w4', 'sq6']")
L += ami('Jonas', "image: 'jonas', ton: '#7fe3dc', repos: 12, dx: -26, quand: '12 jours', fini: 'Dernière séance, 16 décembre', etoiles: 1, sur: 'canapé',\n    exos: [['sqb', 'Squat', '3 séries'], ['curl', 'Curl', '3 séries'], ['rameur', 'Rameur', '15 min']], prix: ['s1']")
T = B['toi']
i = h.index("const AMIS = ["); j = h.index("]\n// l'ordre des dessins")
h = h[:i] + "// où « Toi » se pose selon sa dernière séance ; x0, y0 : le coin de son morceau d'image sur la carte\nconst LIEUX = " + json.dumps(T).replace('"', '').replace('salle:', '\n  salle:').replace('}, ', '},\n  ').replace('}}', '},\n}') + "\nconst AMIS = [\n  { nom: 'Toi', ...LIEUX.salle, ton: '#3fd6cd', quand: 'ce soir' },\n" + L + h[j:]
R('<title>Maquette, la salle entre amis</title>', '<title>Maquette, la salle entre amis</title>')
entre('<meta name="claude:search" content="', '">', '<meta name="claude:search" content="Maquette interactive d\'une app de sport entre amis : une carte illustrée vue de haut au coucher du soleil, avec une salle de musculation en plein air, un terrain de basket, un terrain de foot, un terrain de unihockey, une piste de course, une route à vélo et une montagne enneigée devant une vieille ville et sa cathédrale. Chaque ami est posé là où il a fait sa dernière séance. On choisit « Ma salle » ou « Mon sport » et on ajoute une séance en quelques touches. Tout est inventé.')
# ---- la carte
R("width: 3000px; height: 3000px; max-width: none; transform-origin: 0 0; will-change: transform; pointer-events: none; }", "width: 3500px; height: 4090px; max-width: none; } .monde { position: absolute; left: 0; top: 0; width: 3500px; height: 4090px; transform-origin: 0 0; will-change: transform; pointer-events: none; } .scene .monde #pose { width: 420px; height: 420px; }")
entre('<img id="salle" src="salle.webp"', '<p class="mot"', '<div class="monde" id="monde"><img id="salle" src="carte.webp" alt="Une carte vue de haut, à Fribourg : la salle de sport en plein air, le basket, le foot, le unihockey, la piste de course, la route à vélo et la montagne enneigée." draggable="false"><img id="pose" alt="" draggable="false"></div>')
R("Fais glisser la salle, touche quelqu’un.", "Fais glisser la carte, touche quelqu’un.")
R('aria-label="Voir toute la salle"', 'aria-label="Voir toute la carte"')
R("const W = 3000, H = 3000", "const W = 3500, H = 4090"); R("img = $('salle')", "img = $('monde')")
R("let e = .3, px", "let e = .3, px") if "let e = .3, px" in h else R("let e = .29, px", "let e = .3, px")
R("e < .24)", "e < .27)"); R("(e < .55 && e >= .24 ? a.dx || 0 : 0)", "(e < .55 ? (a.dx || 0) * (e < .27 ? .3 : 1) : 0)")
R("aller(.29, .478, .45)", "aller(.3, .42, .42)"); R("- .478 * W * e;", "- .42 * W * e;"); R("- .45 * H * e; peindre()", "- .42 * H * e; peindre()")
R("aller(Math.max(.72, e), a.cx, a.cy, .5, .55)", "aller(Math.max(.85, e), a.cx, a.cy, .5, .55)")
R("Math.max(26, 95 * e)", "Math.max(24, 80 * e)")
R("$('amis').innerHTML = AMIS.map(", "const ranger = () => $('amis').innerHTML = AMIS.map("); R(".join('')\n$('amis').addEventListener", ".join('')\nranger()\n$('amis').addEventListener")
R('src="ami-${a.image}.webp"', 'src="gros-${a.image}.webp"')
R('<i style="${dessin(x[0], a.f)}"></i>', "${x[0].startsWith('s:') ? `<i class=\"sp\">${ico(SPORTS[x[0].slice(2)].trait)}</i>` : `<i style=\"${dessin(x[0], a.f)}\"></i>`}")
R("['Le jour et l’heure de ma séance', 1], ['Mes exercices, sans les poids', 1], ['Me montrer dans la salle', 1]", "['Le jour et l’heure de mes séances', 1], ['Mes exercices, sans les poids', 1], ['Mes sports et leur durée', 1], ['Me montrer sur la carte', 1]")
R("Jamais montré : tes poids séance par séance, tes notes, tes douleurs, ton âge, ton poids.", "Jamais montré : où tu étais, tes poids séance par séance, tes notes, tes douleurs, ton âge, ton poids.")
R("vous vous voyez tous les deux dans la salle", "vous vous voyez tous les deux sur la carte")
R("AMIS.slice(1)].map((a) => `<li>", "AMIS.slice(1, 6)].map((a) => `<li>")
# ---- le titre qui ouvre le choix, l'écran Moi en deux versions
TITRE = '<h1><button type="button" class="titre" data-choix><span data-titre>Ma salle</span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><i class="coche" data-coche hidden><svg class="i" viewBox="0 0 24 24"><path d="M5 13l4.5 4.5L19 7"/></svg></i></h1>'
R('<header class="barre"><h1>Ma salle</h1>', '<header class="barre">' + TITRE, 2)
R('src="ami-toi.webp" alt="Toi dans la salle, au développé militaire, devant le mur Outils numériques."', 'id="moi-image" src="gros-toi-salle.webp" alt="Toi, là où tu as fait ta dernière séance."')
i = h.index('      <div class="carte plan">'); j = h.index('    </div>\n  </section>', i)
salle = h[i:j]
h = h[:i] + '      <div id="moi-salle" class="bloc">\n' + salle + '      </div>\n      <div id="moi-sport" class="bloc" hidden></div>\n' + h[j:]
R('    </div>\n  </section>\n  <section class="vue" id="v-moi"', '    </div>\n    <div class="pied" id="pied-sport" hidden><button type="button" class="principal" id="ajouter">Ajouter une séance</button></div>\n  </section>\n  <section class="vue" id="v-moi"')
R('  .badge.rien { background: none;', '  .badge.rien { background: none;') if False else None
R("  .deux { display: grid;", """  .bloc { display: grid; gap: 12px; } .pied { flex: none; padding: 10px 16px 12px; border-top: 1px solid var(--trait); background: var(--profond); }
  .badge svg.i { width: 17px; height: 17px; } .bande .double { display: grid; gap: 3px; } .en-sport .carte img { height: min(228px, 30dvh); object-position: 50% 62%; }
  .faites li { min-height: 46px; padding: 4px 14px 4px 8px; } .faites small { font-weight: 400; } .faites .sp { flex: none; width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: var(--profond); color: var(--turquoise); }
  .deux { display: grid;""")
R(".barre h1 { font-size: 27px;", ".barre h1 { display: flex; align-items: center; gap: 4px; font-size: 27px;")
R(".choix2 { display: grid;", ".titre { display: flex; align-items: center; gap: 5px; min-height: 44px; padding: 0; border: 0; background: none; font: inherit; letter-spacing: inherit; white-space: nowrap; } .titre .i { width: 20px; height: 20px; color: var(--turquoise); } .coche { flex: none; width: 18px; height: 18px; display: grid; place-items: center; border-radius: 50%; background: #3ddc84; color: var(--profond); } .barre h1:has([data-coche]:not([hidden])) .titre .i { display: none; } .coche { margin-left: 5px; } .coche .i { width: 12px; height: 12px; stroke-width: 4; }\n.choix2 { display: grid;")
R(".choix2 button { min-height: 40px; padding: 0 15px;", ".choix2 button { min-height: 40px; padding: 0 12px;")
R(".exos li { min-height: 46px;", ".exos .sp { display: grid; place-items: center; color: var(--turquoise); } .exos li { min-height: 46px;")
i = h.index(".numero { text-align"); h = h[:i] + """.gros-choix { display: grid; gap: 10px; } .gros-choix button { display: grid; grid-template-columns: 52px 1fr 24px; align-items: center; gap: 2px 13px; min-height: 82px; padding: 12px 14px; border: 1px solid var(--trait); border-radius: 18px; background: var(--carte); text-align: left; } .gros-choix button > i { grid-row: 1 / 3; width: 52px; height: 52px; display: grid; place-items: center; border-radius: 15px; background: var(--profond); color: var(--turquoise); } .gros-choix i .i { width: 28px; height: 28px; } .gros-choix b { align-self: end; font-size: 18px; } .gros-choix small { grid-column: 2; align-self: start; } .gros-choix button > .i { grid-column: 3; grid-row: 1 / 3; } .gros-choix [aria-pressed=true] { border-color: var(--turquoise); }
.sports { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 8px; } .sports button { display: grid; justify-items: center; align-content: center; gap: 4px; min-height: 72px; padding: 6px 2px; border: 1px solid var(--trait); border-radius: 16px; background: var(--carte); font-weight: 600; font-size: 15px; } .sports .i { width: 26px; height: 26px; color: var(--turquoise); } .sports [aria-pressed=true] { background: var(--turquoise); border-color: var(--turquoise); color: var(--profond); } .sports [aria-pressed=true] .i { color: var(--profond); }
.duree { display: grid; grid-template-columns: 56px 1fr 56px; align-items: center; padding: 6px; border: 1px solid var(--trait); border-radius: 18px; background: var(--carte); text-align: center; } .duree b { font-size: 25px; font-weight: 700; } .duree button { width: 52px; height: 52px; display: grid; place-items: center; padding: 0; border: 1px solid var(--trait); border-radius: 14px; background: var(--touche); }
.jours { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; } .jours button { min-height: 46px; padding: 0 4px; border: 1px solid var(--trait); border-radius: 14px; background: var(--carte); font-weight: 600; font-size: 15px; } .jours [aria-pressed=true] { background: var(--turquoise); border-color: var(--turquoise); color: var(--profond); }
""" + h[i:]
# ---- le comportement
R("// ---- Les onglets\n", r"""// ---- « Ma salle » ou « Mon sport » : le même compte, deux façons de noter
const SPORTS = {
  basket: { nom: 'Basket', quoi: 'Entraînement', min: 90, trait: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3v18M5.7 5.7c3.4 3.4 3.4 9.2 0 12.6M18.3 5.7c-3.4 3.4-3.4 9.2 0 12.6' },
  foot: { nom: 'Foot', quoi: 'Entraînement', min: 90, trait: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8.2l3.6 2.6-1.4 4.2H9.8l-1.4-4.2zM12 3v5.2M20.6 9.6l-5 1.2M17.4 19.1L14.2 15M6.6 19.1L9.8 15M3.4 9.6l5 1.2' },
  unihockey: { nom: 'Unihockey', quoi: 'Entraînement', min: 105, trait: 'M18.5 3L10 17c-1.2 2-2.6 3-4.8 3H3.5M18.5 20.5a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z' },
  course: { nom: 'Course', quoi: 'Footing', min: 45, trait: 'M15 5.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM7.5 9.5l4-2.2 3 1.2 1.6 2.4 3 .8M12.2 8l-2 5.2 3.6 2.8-1 5.5M9.6 14.6L8.4 18H4.6' },
  velo: { nom: 'Vélo', quoi: 'Sortie', min: 180, trait: 'M5.8 18.5a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zM18.2 18.5a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zM5.8 14.9l3.6-6.4h6l2.8 6.4M9.4 8.5l3 6.4H5.8M12.4 14.9l3-6.4L14.6 6h2.6M8 8.5h2.6' },
  raquettes: { nom: 'Raquettes', quoi: 'Sortie', min: 150, trait: 'M2.5 19.5L9 7l4.4 7.2 2.1-3L21.500 19.500zM7 11l2 1.700 2.200-1.900' },
}
const HALTERE = 'M2 12h2M20 12h2M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10'
let mode = 'salle', sport = 'basket', choisi = 'basket', duree = 90, jour = 0, revient = false, minuteur = 0
const faites = [], prevus = [], JOURS = ['Ce soir', 'Hier', 'Samedi']
const SEMAINE = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'], PREVU = { basket: 4, foot: 1, unihockey: 3, course: 2, velo: 5, raquettes: 6 }
const heures = (m) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`
/** Pose « Toi » sur la carte, au terrain de la dernière séance. */
const poser = (lieu) => { const l = LIEUX[lieu]; Object.assign(AMIS[0], l); const p = $('pose'); p.src = `pose-${lieu}.webp`; p.style.left = l.x0 + 'px'; p.style.top = l.y0 + 'px'; $('moi-image').src = `gros-toi-${lieu}.webp`; if (scene.clientWidth) peindre() }
const adapter = () => {
  const s = mode === 'sport'
  for (const t of document.querySelectorAll('[data-titre]')) t.textContent = s ? 'Mon sport' : 'Ma salle'
  $('moi-salle').hidden = s; $('moi-sport').hidden = $('pied-sport').hidden = !s; $('v-seul').classList.toggle('en-sport', s)
  if (s) {
    const n = PREVU[sport], pour = (i) => i === n ? sport : prevus.find((p) => p.jour === i)?.sport, fait0 = faites.find((f) => f.jour === 0)
    $('moi-sport').innerHTML = `<div class="carte plan"><div class="bande">${'LMMJVSD'.split('').map((j, i) => `<span class="${i ? '' : 'ce'}">${j}<i class="badge ${i === 0 && fait0 ? 'fait' : pour(i) ? '' : 'rien'}">${i === 0 && fait0 ? ico(SPORTS[fait0.sport].trait) : pour(i) ? ico(SPORTS[pour(i)].trait) : '·'}</i></span>`).join('')}</div>
      <p><small>${SEMAINE[n]}</small><span><i class="badge">${ico(SPORTS[sport].trait)}</i><b>${SPORTS[sport].nom}, ${SPORTS[sport].quoi.toLowerCase()}</b><em>${heures(SPORTS[sport].min)}</em></span></p></div>
      <ul class="carte liste faites">${[...faites, { sport, jour: 9, min: SPORTS[sport].min, quoi: SPORTS[sport].quoi }].slice(0, 2).map((f) => `<li><i class="sp">${ico(SPORTS[f.sport].trait)}</i><span>${SPORTS[f.sport].nom}, ${f.quoi.toLowerCase()}<br><small>${JOURS[f.jour] ?? SEMAINE[PREVU[f.sport]] + ' dernier'}</small></span><span class="fin">${heures(f.min)}</span></li>`).join('')}</ul>`
  }
  onglets()
}
const cocher = () => { clearTimeout(minuteur); for (const c of document.querySelectorAll('[data-coche]')) c.hidden = false; minuteur = setTimeout(() => { for (const c of document.querySelectorAll('[data-coche]')) c.hidden = true }, 4000) }
const grille = (actif) => `<div class="sports">${Object.entries(SPORTS).map(([k, s]) => `<button type="button" data-s="${k}" aria-pressed="${k === actif}">${ico(s.trait)}${s.nom}</button>`).join('')}</div>`
const choisirMode = () => montrer(entete('Que veux-tu noter ?') + `<div class="gros-choix"><button type="button" data-m="salle" aria-pressed="${mode === 'salle'}"><i>${ico(HALTERE)}</i><b>Ma salle</b><small>Programme, séries et charges</small>${ico('M9 5l7 7-7 7')}</button><button type="button" data-m="sport" aria-pressed="${mode === 'sport'}"><i>${ico(SPORTS.basket.trait)}</i><b>Mon sport</b><small>Une séance en trois touches</small>${ico('M9 5l7 7-7 7')}</button></div><p><small>Tu peux changer quand tu veux, rien n’est perdu.</small></p>`)
const choisirSport = () => montrer(entete('Ton sport principal') + grille('') + '<p><small>Tu pourras noter tous les autres aussi.</small></p>')
const formulaire = () => montrer(entete('Ajouter une séance') + grille(choisi)
  + `<div class="duree"><button type="button" data-d="-15" aria-label="Moins">${ico('M5 12h14')}</button><b id="duree">${heures(duree)}</b><button type="button" data-d="15" aria-label="Plus">${ico('M12 5v14M5 12h14')}</button></div>
  <div class="jours">${['Aujourd’hui', 'Hier', 'Samedi'].map((j, i) => `<button type="button" data-j="${i}" aria-pressed="${i === jour}">${j}</button>`).join('')}</div>
  <div class="carte liste"><button type="button" role="switch" aria-checked="${revient}" data-revient>Revient chaque semaine<span class="inter"></span></button></div>
  <button type="button" class="principal" id="garder">Ajouter</button>`)
fond.addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return
  if (b.dataset.m === 'salle') { mode = 'salle'; poser('salle'); feuille.close(); adapter(); vue('seul') }
  if (b.dataset.m === 'sport') choisirSport()
  if (b.dataset.s && !$('garder')) { mode = 'sport'; sport = choisi = b.dataset.s; duree = SPORTS[sport].min; poser(sport); feuille.close(); adapter(); vue('seul') }
  else if (b.dataset.s) { choisi = b.dataset.s; duree = SPORTS[choisi].min; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); $('duree').textContent = heures(duree) }
  if (b.dataset.d) { duree = Math.min(600, Math.max(15, duree + +b.dataset.d)); $('duree').textContent = heures(duree) }
  if (b.dataset.j) { jour = +b.dataset.j; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b) }
  if ('revient' in b.dataset) { revient = !revient; b.setAttribute('aria-checked', revient) }
  if (b.id === 'garder') { faites.unshift({ sport: choisi, jour, min: duree, quoi: SPORTS[choisi].quoi }); faites.sort((a, c) => a.jour - c.jour); if (revient) prevus.push({ sport: choisi, jour: [0, 6, 5][jour] }); AMIS[0].quand = ['ce soir', 'hier', 'samedi'][faites[0].jour]; poser(faites[0].sport); ranger(); feuille.close(); adapter(); cocher() }
})
$('ajouter').addEventListener('click', () => { jour = 0; revient = false; choisi = sport; duree = SPORTS[sport].min; formulaire() })
document.addEventListener('click', (ev) => { if (ev.target.closest('[data-choix]')) choisirMode() })

// ---- Les onglets
""")
i = h.index("const vue = (v) => {"); j = h.index("$('nav').addEventListener")
h = h[:i] + """let ici = 'amis'
const onglets = () => { $('nav').innerHTML = ONGLETS.map((o) => { const s = mode === 'sport'; return `<button type="button" data-o="${o[0]}" ${o[0] === (ici === 'seul' ? 'amis' : ici) ? 'aria-current="page"' : ''}>${ico(o[0] === 'amis' && s ? SPORTS[sport].trait : o[2])}${o[1] === 'Moi' ? 'Alex' : s && o[0] === 'amis' ? 'Mon sport' : s && o[1] === 'Programme' ? 'Séances' : o[1]}</button>` }).join('') }
const vue = (v) => {
  ici = v; for (const x of ['amis', 'seul', 'moi']) $('v-' + x).hidden = x !== v
  onglets(); if (v === 'amis') peindre()
}
""" + h[j:]
R("vue('amis')\npx =", "vue('amis'); poser('salle')\npx =")
open(D + 'page/index.html', 'w').write(h)
