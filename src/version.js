// Version du CODE de l'app (JavaScript), distincte de la version de l'APK (app.json).
// Les mises à jour sans build (EAS Update) changent ce numéro SANS toucher à app.json :
// modifier la version dans app.json changerait l'empreinte native et l'APK installé refuserait la mise à jour.
export const JS_VERSION = '1.65';

// Nouveautés affichées UNE fois après une mise à jour (message « Almanac mis à jour »).
// À réécrire à chaque version (quelques lignes courtes).
export const JS_NOTES = [
  'Camembert Catégories : un point de couleur et les substances du groupe, catégories en tête',
  'Cinétiques : défilement réparé, éditeur simplifié, plateau en minutes ou en heures',
  'La première cinétique associée devient la favorite, pré-remplie au log',
  'Mes cinétiques dans les réglages : créer, modifier et supprimer les cinétiques perso',
  'Durées revues pour l’alprazolam et le LSD ; ouverture plus rapide de Nouvelle substance',
];
