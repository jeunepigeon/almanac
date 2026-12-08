// Version du CODE de l'app (JavaScript), distincte de la version de l'APK (app.json).
// Les mises à jour sans build (EAS Update) changent ce numéro SANS toucher à app.json :
// modifier la version dans app.json changerait l'empreinte native et l'APK installé refuserait la mise à jour.
export const JS_VERSION = '1.95';

// Nouveautés affichées UNE fois après une mise à jour (message « Almanac mis à jour »).
// À réécrire à chaque version (quelques lignes courtes).
export const JS_NOTES = [
  'Les cases du calendrier ne se redessinent plus pour rien : 4128 rendus en trop',
  'Les logs partent dans le presse-papier dès la fin de l\'enregistrement',
  'README remis à jour, bloqué en 1.31',
];
