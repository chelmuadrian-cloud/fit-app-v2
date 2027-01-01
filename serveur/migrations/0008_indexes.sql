-- Index de lecture du cercle et du tableau des avis.
CREATE INDEX invitations_auteur_date ON invitations (par, cree_le);
CREATE INDEX avis_recents ON avis (recu_le DESC, id);
CREATE INDEX avis_non_lus ON avis (lu) WHERE lu = 0;
CREATE INDEX versions_page ON versions (compte, garde_le DESC, id);

-- La clé du compte ne précède pas la date dans les purges globales.
CREATE INDEX essais_fin ON essais (fin);
CREATE INDEX invitations_fin ON invitations (expire_le);
CREATE INDEX appareils_fin ON appareils (expire_le);
CREATE INDEX versions_fin ON versions (garde_le);
CREATE INDEX bravos_fin ON bravos (le);
CREATE INDEX defis_fin ON defis (fin);

-- Compteurs quotidiens, sans adresse, compte, requête ou contenu.
CREATE TABLE bilan_service (
  jour INTEGER PRIMARY KEY,
  origine_historique INTEGER NOT NULL DEFAULT 0,
  pannes_synchro INTEGER NOT NULL DEFAULT 0
);
