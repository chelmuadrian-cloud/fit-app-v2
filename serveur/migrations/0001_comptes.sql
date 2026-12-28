-- Les comptes. Ne jamais modifier une migration publiée : en ajouter une.
-- Les dates sont en millisecondes. Aucun code ni jeton n'est gardé, seulement son empreinte.

CREATE TABLE comptes (
  id TEXT PRIMARY KEY,
  surnom TEXT NOT NULL,
  admin INTEGER NOT NULL DEFAULT 0,
  cree_le INTEGER NOT NULL,
  accord INTEGER NOT NULL,
  accord_le INTEGER NOT NULL
);
CREATE UNIQUE INDEX un_seul_admin ON comptes (admin) WHERE admin = 1;

CREATE TABLE invitations (
  id TEXT PRIMARY KEY,
  empreinte TEXT NOT NULL UNIQUE,
  surnom TEXT NOT NULL,
  admin INTEGER NOT NULL DEFAULT 0,
  cree_le INTEGER NOT NULL,
  expire_le INTEGER NOT NULL
);

-- Les façons d'entrer dans un compte. Aujourd'hui le code de secours ; un e-mail pourra s'ajouter sans toucher aux comptes.
CREATE TABLE acces (
  id TEXT PRIMARY KEY,
  compte TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  genre TEXT NOT NULL,
  empreinte TEXT NOT NULL UNIQUE,
  cree_le INTEGER NOT NULL
);
CREATE INDEX acces_par_compte ON acces (compte);

-- Un téléphone connecté. ancien : le jeton d'avant, encore bon tant que le nouveau n'a pas servi (la réponse a pu se perdre).
CREATE TABLE appareils (
  id TEXT PRIMARY KEY,
  compte TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  jeton TEXT NOT NULL UNIQUE,
  jeton_fin INTEGER NOT NULL,
  renouvellement TEXT NOT NULL,
  ancien TEXT,
  confirme INTEGER NOT NULL DEFAULT 0,
  cree_le INTEGER NOT NULL,
  renouvele_le INTEGER NOT NULL,
  expire_le INTEGER NOT NULL
);
CREATE INDEX appareils_par_compte ON appareils (compte);

-- Les codes faux, comptés par réseau pendant une heure.
CREATE TABLE essais (
  cle TEXT PRIMARY KEY,
  nombre INTEGER NOT NULL,
  fin INTEGER NOT NULL
);
