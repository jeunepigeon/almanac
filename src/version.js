// Version du CODE de l'app (JavaScript), distincte de la version de l'APK (app.json).
// Les mises à jour sans build (EAS Update) changent ce numéro SANS toucher à app.json :
// modifier la version dans app.json changerait l'empreinte native et l'APK installé refuserait la mise à jour.
export const JS_VERSION = '1.74';

// Nouveautés affichées UNE fois après une mise à jour (message « Almanac mis à jour »).
// À réécrire à chaque version (quelques lignes courtes).
export const JS_NOTES = [
  'Liste des cinétiques du log en panneau flottant : la carte ne saute plus',
  'Le plateau ne touche plus le haut du cadre, repère « 1 » retiré',
  'Prise sans cinétique choisie : plus de courbe, plus de repli sur la favorite',
  'Flash du calendrier à la couleur de la prise, joué une fois le mois peint',
  'Saut instantané au-delà de deux mois',
];
