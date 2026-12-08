// 1.93 : geler les pages qui ne sont pas à l'écran.
//
// Les quatre pages d'une substance et les quatre du global sont montées en permanence, pour
// que le glissement latéral soit instantané. Mais elles restent toutes abonnées aux prises :
// une écriture en faisait redessiner huit, dont sept invisibles. La télémétrie l'a montré
// noir sur blanc — 76 rendus du calendrier et 110 de lignes de prises en 27 secondes, alors
// que la carte du jour était ouverte par-dessus tout ça.
//
// Le principe : tant qu'une page n'est pas active, on renvoie l'élément React précédent, à
// l'identique. React compare les références, voit la même, et saute tout le sous-arbre. La
// page est reconstruite avec des données fraîches dès qu'elle redevient active — c'est le
// changement d'onglet lui-même qui déclenche la reconstruction.
//
// Première construction exceptée : une page jamais bâtie l'est même hors écran, sinon le
// pré-montage échelonné ne servirait plus à rien et le glissement redeviendrait saccadé.
import { useMemo, useRef } from 'react';

export function useGelPage(actif, fabrique, deps) {
  const dernier = useRef(null);
  return useMemo(() => {
    if (!actif && dernier.current) return dernier.current;
    dernier.current = fabrique();
    return dernier.current;
  }, [actif, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
}
