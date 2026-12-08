// 1.91 : conserver l'identité des tableaux qui n'ont pas changé.
//
// Après chaque écriture, markersByDay était reconstruit intégralement : nouvel objet, et un
// tableau neuf pour chacune des ~692 journées. Les calculs étaient rapides (moins de 8 ms),
// mais pour React chaque case de calendrier recevait une valeur différente, donc son mémo
// échouait et elle se redessinait. Deux cents cases reconstruites parce qu'une prise a bougé.
//
// On compare le nouveau résultat à l'ancien, journée par journée, et on réutilise l'ancien
// tableau quand le contenu est identique. Une écriture ne touche qu'un jour : les 691 autres
// gardent leur référence, leurs cases bâillent et ne se redessinent pas.
export function stabiliserMap(neuf, ancien) {
  if (!ancien) return neuf;
  const clesN = Object.keys(neuf);
  const out = {};
  let identique = clesN.length === Object.keys(ancien).length;
  for (const cle of clesN) {
    const a = ancien[cle];
    const n = neuf[cle];
    const pareil = a && a.length === n.length && a.every((v, i) => v === n[i]);
    out[cle] = pareil ? a : n;
    if (!pareil) identique = false;
  }
  // 1.95 : si rien n'a changé, on rend l'ANCIEN objet. Sinon son identité neuve suffisait à
  // faire changer la fonction de rendu de la liste, donc à redessiner tous les mois montés.
  return identique ? ancien : out;
}
