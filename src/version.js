// Version du CODE de l'app (JavaScript), distincte de la version de l'APK (app.json).
// Les mises à jour sans build (EAS Update) changent ce numéro SANS toucher à app.json :
// modifier la version dans app.json changerait l'empreinte native et l'APK installé refuserait la mise à jour.
export const JS_VERSION = '1.63';

// Nouveautés affichées UNE fois après une mise à jour (message « Almanac mis à jour »).
// À réécrire à chaque version (quelques lignes courtes).
export const JS_NOTES = [
  'Le + rond ouvre « Logger une prise » : dernières substances en haut, une touche pour logger',
  'Nouvelle fenêtre de prise : quand, dosage (derniers dosages en pastilles), note',
  'Nouvelle substance : depuis le + des bandeaux',
  'Stats : camembert par Substances ou par Catégories ; Recherche : nombre de jours et de prises',
  'Verrou : reste au-dessus de tout, captures bloquées pendant le verrouillage',
];
