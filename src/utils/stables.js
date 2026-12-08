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
  const out = {};
  for (const cle of Object.keys(neuf)) {
    const a = ancien[cle];
    const n = neuf[cle];
    out[cle] = (a && a.length === n.length && a.every((v, i) => v === n[i])) ? a : n;
  }
  return out;
}
