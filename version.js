// Version du CODE de l'app (JavaScript), distincte de la version de l'APK (app.json).
// Les mises à jour sans build (EAS Update) changent ce numéro SANS toucher à app.json :
// modifier la version dans app.json changerait l'empreinte native et l'APK installé refuserait la mise à jour.
export const JS_VERSION = '1.66';

// Nouveautés affichées UNE fois après une mise à jour (message « Almanac mis à jour »).
// À réécrire à chaque version (quelques lignes courtes).
export const JS_NOTES = [
  'Les courbes tracent aussi les prises déjà enregistrées, sans rien ressaisir',
  'Camembert Catégories : un point par substance du groupe, plus de liste de noms',
  'Éditeur de cinétique refait : cinq lignes, plateau en heures ou en minutes',
  'Onglet Cinétique plus clair quand aucune cinétique n’est associée',
  'Étoile de la favorite en jaune ; ouverture de Nouvelle substance sans à-coup',
];
