// Version du CODE de l'app (JavaScript), distincte de la version de l'APK (app.json).
// Les mises à jour sans build (EAS Update) changent ce numéro SANS toucher à app.json :
// modifier la version dans app.json changerait l'empreinte native et l'APK installé refuserait la mise à jour.
export const JS_VERSION = '1.64';

// Nouveautés affichées UNE fois après une mise à jour (message « Almanac mis à jour »).
// À réécrire à chaque version (quelques lignes courtes).
export const JS_NOTES = [
  'Nouvel onglet Cinétique : la courbe des prises, de la montée à la demi-vie',
  '114 cinétiques incluses, à associer à une substance (plusieurs voies possibles)',
  'Cinétiques personnalisées : duplication et réglage des durées au doigt ou au chiffre',
  'Une favorite par substance, pré-remplie dans la fenêtre de prise',
  'Les cinétiques personnalisées partent dans les sauvegardes et les exports',
];
