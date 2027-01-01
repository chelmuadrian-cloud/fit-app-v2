-- Les anciens appareils pouvaient se contredire. Ne jamais déduire un
-- consentement d'une vitrine déjà publiée. La prochaine ouverture propose
-- de confirmer le partage. Aucune fiche d'entraînement n'est modifiée.
ALTER TABLE comptes ADD COLUMN masque INTEGER NOT NULL DEFAULT 0;
ALTER TABLE comptes ADD COLUMN choix_vitrine TEXT;
ALTER TABLE comptes ADD COLUMN revision_vitrine INTEGER NOT NULL DEFAULT 0;
UPDATE comptes SET masque = 1, revision_vitrine = 1;

-- L’ancien Worker peut rester actif quelques instants entre migration et déploiement.
-- Les vitrines sont uniquement des copies destinées aux amis, régénérées sur accord.
-- Vider ces copies puis imposer une révision explicite, même lors d’un UPSERT.
DELETE FROM vitrines;
ALTER TABLE vitrines ADD COLUMN revision INTEGER NOT NULL DEFAULT -1 CHECK (revision >= 0);
