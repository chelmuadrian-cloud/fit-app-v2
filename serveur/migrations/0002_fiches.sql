-- La synchronisation. Une fiche = une séance, un programme, un exercice créé, un réglage…
ALTER TABLE comptes ADD COLUMN rev INTEGER NOT NULL DEFAULT 0;
-- 1 : la personne envoie aussi son âge, sa taille et son poids.
ALTER TABLE comptes ADD COLUMN corps INTEGER NOT NULL DEFAULT 0;

-- rev : numéro d'ordre dans le compte, toujours croissant. contenu : null si la fiche est supprimée (la marque reste).
-- format : la version des données de l'app qui l'a écrite.
CREATE TABLE fiches (
  compte TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  cle TEXT NOT NULL,
  rev INTEGER NOT NULL,
  le INTEGER NOT NULL,
  format INTEGER NOT NULL,
  contenu TEXT,
  PRIMARY KEY (compte, cle)
);
CREATE UNIQUE INDEX fiches_par_rev ON fiches (compte, rev);

-- Ce qui a été supprimé ou remplacé, récupérable 30 jours.
CREATE TABLE versions (
  id TEXT PRIMARY KEY,
  compte TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  cle TEXT NOT NULL,
  le INTEGER NOT NULL,
  format INTEGER NOT NULL,
  contenu TEXT NOT NULL,
  raison TEXT NOT NULL,
  garde_le INTEGER NOT NULL
);
CREATE INDEX versions_par_compte ON versions (compte, garde_le);
