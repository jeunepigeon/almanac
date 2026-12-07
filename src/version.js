// Version du CODE de l'app (JavaScript), distincte de la version de l'APK (app.json).
// Les mises à jour sans build (EAS Update) changent ce numéro SANS toucher à app.json :
// modifier la version dans app.json changerait l'empreinte native et l'APK installé refuserait la mise à jour.
export const JS_VERSION = '1.72';

// Nouveautés affichées UNE fois après une mise à jour (message « Almanac mis à jour »).
// À réécrire à chaque version (quelques lignes courtes).
export const JS_NOTES = [
  'Onglets : calendrier, recherche, cinétique, stats',
  'Cinétique globale : une courbe par substance, superposées, à sa couleur',
  'Même ligne de prise partout : voie, date ou compteur, crayon et poubelle',
  'Une prise mène à sa substance ; depuis la recherche, au jour du calendrier',
  'Suppression directe depuis la recherche, sans passer par la carte du jour',
];
