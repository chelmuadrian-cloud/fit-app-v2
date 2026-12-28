-- Les amis. par : qui a invité ; son compte et celui qui naît de l'invitation deviennent amis.
ALTER TABLE invitations ADD COLUMN par TEXT;

-- Une amitié s'écrit dans les deux sens : a voit b, b voit a. Les deux lignes naissent et disparaissent ensemble.
CREATE TABLE amities (
  a TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  b TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  depuis INTEGER NOT NULL,
  PRIMARY KEY (a, b)
);

-- Ce que chacun a choisi de montrer, préparé par son téléphone. Aucun ami ne lit jamais une fiche.
CREATE TABLE vitrines (
  compte TEXT PRIMARY KEY REFERENCES comptes (id) ON DELETE CASCADE,
  contenu TEXT NOT NULL,
  le INTEGER NOT NULL
);

-- Un « Bravo » par personne et par séance.
CREATE TABLE bravos (
  de TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  pour TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  seance TEXT NOT NULL,
  le INTEGER NOT NULL,
  PRIMARY KEY (de, pour, seance)
);
CREATE INDEX bravos_recus ON bravos (pour, le);
