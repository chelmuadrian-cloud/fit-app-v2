-- Les clés d'accès : l'empreinte, le visage ou le code du téléphone, à la place d'un code à recopier.
-- cle : son nom public. publique : ce qui vérifie une signature. Ni l'un ni l'autre ne permet d'entrer.
CREATE TABLE cles (
  id TEXT PRIMARY KEY,
  compte TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  cle TEXT NOT NULL UNIQUE,
  publique TEXT NOT NULL,
  algo INTEGER NOT NULL,
  cree_le INTEGER NOT NULL,
  vue_le INTEGER NOT NULL
);
CREATE INDEX cles_par_compte ON cles (compte);

-- Ce qu'une clé doit signer pour entrer : au hasard, une seule fois, dix minutes.
CREATE TABLE defis (
  empreinte TEXT PRIMARY KEY,
  fin INTEGER NOT NULL
);

-- Le jour où la personne a gardé son code de secours, pour l'aider à retrouver sa capture d'écran.
ALTER TABLE acces ADD COLUMN note_le INTEGER;
