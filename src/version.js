// Version du CODE de l'app (JavaScript), distincte de la version de l'APK (app.json).
// Les mises à jour sans build (EAS Update) changent ce numéro SANS toucher à app.json :
// modifier la version dans app.json changerait l'empreinte native et l'APK installé refuserait la mise à jour.
export const JS_VERSION = '1.68';

// Nouveautés affichées UNE fois après une mise à jour (message « Almanac mis à jour »).
// À réécrire à chaque version (quelques lignes courtes).
export const JS_NOTES = [
  'Onglet Cinétique vraiment en deuxième position, après le calendrier',
  'Courbes revues : plus de palier artificiel, les benzos descendent enfin comme elles le font',
  'Redoser ne double plus la courbe, ça la prolonge',
  'Recherche par surnom : xan, dhc, 2cb, kéta, proto, speed et 200 autres',
  'Nicotine en buccale, LSD en orale ; suppression d’une prise avec sa date',
  'Pilule + agrandie ; fenêtres de cinétique qui ne sautent plus et se ferment au clic en dehors',
];
