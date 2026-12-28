/** Fabriqué par outils/dessins/corps.py : la taille de l’image du corps vu de dos, et la place de chaque zone en pour cent. */
export const CORPS = {
  homme: {
    taille: [520, 900],
    zones: {"nuque": [50.0, 15.4], "haut-dos": [50.0, 25.0], "bas-dos": [50.0, 42.0], "epaule-g": [30.6, 21.2], "coude-g": [17.3, 33.0], "poignet-g": [9.4, 46.9], "hanche-g": [33.8, 46.0], "cuisse-g": [38.2, 58.2], "genou-g": [37.0, 69.2], "mollet-g": [36.4, 79.5], "cheville-g": [35.6, 93.7], "epaule-d": [69.4, 21.2], "coude-d": [82.7, 33.0], "poignet-d": [90.6, 46.9], "hanche-d": [66.1, 46.0], "cuisse-d": [61.8, 58.2], "genou-d": [63.0, 69.2], "mollet-d": [63.6, 79.5], "cheville-d": [64.3, 93.7]},
  },
  femme: {
    taille: [465, 900],
    zones: {"nuque": [50.0, 17.0], "haut-dos": [50.0, 26.0], "bas-dos": [50.0, 43.1], "epaule-g": [31.6, 22.3], "coude-g": [16.7, 34.3], "poignet-g": [9.1, 46.6], "hanche-g": [33.4, 48.8], "cuisse-g": [37.3, 59.9], "genou-g": [35.5, 70.3], "mollet-g": [34.2, 80.6], "cheville-g": [32.4, 94.9], "epaule-d": [68.4, 22.3], "coude-d": [83.3, 34.3], "poignet-d": [90.9, 46.6], "hanche-d": [66.6, 48.8], "cuisse-d": [62.7, 59.9], "genou-d": [64.5, 70.3], "mollet-d": [65.8, 80.6], "cheville-d": [67.6, 94.9]},
  },
} as const
