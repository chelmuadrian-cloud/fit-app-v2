-- Les avis écrits dans l'app. id : fabriqué par le téléphone, pour qu'un envoi répété ne fasse qu'un avis.
-- le : quand la personne l'a écrit. recu_le : quand le serveur l'a reçu, pour la limite par jour. Le surnom se lit dans le compte.
CREATE TABLE avis (
  id TEXT PRIMARY KEY,
  compte TEXT NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  genre TEXT NOT NULL,
  texte TEXT NOT NULL,
  version TEXT NOT NULL,
  le INTEGER NOT NULL,
  recu_le INTEGER NOT NULL,
  lu INTEGER NOT NULL DEFAULT 0,
  traite INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX avis_par_compte ON avis (compte, recu_le);
