// Format adaptatif de durée pour le compteur "temps depuis dernière conso".
// Mots complets, pluriels corrects.
//
// Règles :
//   < 1 min  -> "45 s"
//   < 1 h    -> "2 min" ou "2 min 30 s"
//   < 1 j    -> "3 heures 12 min"
//   < 1 mois -> "5 jours 3 heures"
//   < 1 an   -> "1 mois 12 jours" (toujours jours, même à 0)
//   >= 1 an  -> "1 an 2 mois 3 jours" / "1 an 0 jours" / "1 an 5 mois 0 jours"
//   1.26 : quand la 2e unité vaut 0, on descend d'une unité (plus parlant que « 0 ») :
//     1 jour 0 heure → « 1 jour 59 min » ; (1.63 : sous 1 jour, « 2 heures 0 min » reste affiché tel quel)
//     2 mois 0 jour → « 2 mois 5 heures » ; 1 an 0 mois → « 1 an 12 jours » (déjà le cas).

const MS_PER_SEC = 1000;
const MS_PER_MIN = 60 * MS_PER_SEC;
const MS_PER_HOUR = 60 * MS_PER_MIN;
const MS_PER_DAY = 24 * MS_PER_HOUR;
// Approximations : 1 mois = 30.4375 jours (365.25/12), 1 an = 365.25 jours.
const MS_PER_MONTH = 30.4375 * MS_PER_DAY;
const MS_PER_YEAR = 365.25 * MS_PER_DAY;

function plural(n, sg, pl) {
  return `${n} ${n > 1 ? pl : sg}`;
}

export function formatDurationSince(timestamp, now = Date.now()) {
  if (!timestamp) return '—';
  const diff = Math.max(0, now - timestamp);

  // < 1 minute : juste les secondes
  if (diff < MS_PER_MIN) {
    const s = Math.floor(diff / MS_PER_SEC);
    return `${s} s`;
  }

  // < 1 heure : minutes (+ secondes si > 0)
  if (diff < MS_PER_HOUR) {
    const m = Math.floor(diff / MS_PER_MIN);
    const s = Math.floor((diff % MS_PER_MIN) / MS_PER_SEC);
    if (s > 0) return `${m} min ${s} s`;
    return `${m} min`;
  }

  // < 1 jour : heures + minutes (toujours afficher minutes même à 0)
  if (diff < MS_PER_DAY) {
    const h = Math.floor(diff / MS_PER_HOUR);
    const m = Math.floor((diff % MS_PER_HOUR) / MS_PER_MIN);
    // 1.63 : minutes toujours affichées, même à 0 (« 2 heures 0 min »)
    return `${plural(h, 'heure', 'heures')} ${m} min`;
  }

  // < 1 mois : jours + heures (toujours afficher heures même à 0)
  if (diff < MS_PER_MONTH) {
    const d = Math.floor(diff / MS_PER_DAY);
    const h = Math.floor((diff % MS_PER_DAY) / MS_PER_HOUR);
    if (h === 0) {
      const m = Math.floor((diff % MS_PER_HOUR) / MS_PER_MIN);
      return m > 0 ? `${plural(d, 'jour', 'jours')} ${m} min` : plural(d, 'jour', 'jours');
    }
    return `${plural(d, 'jour', 'jours')} ${plural(h, 'heure', 'heures')}`;
  }

  // < 1 an : mois + jours (toujours afficher jours même à 0)
  if (diff < MS_PER_YEAR) {
    const months = Math.floor(diff / MS_PER_MONTH);
    const remAfterMonths = diff - months * MS_PER_MONTH;
    const d = Math.floor(remAfterMonths / MS_PER_DAY);
    if (d === 0) {
      const h = Math.floor(remAfterMonths / MS_PER_HOUR);
      return h > 0 ? `${months} mois ${plural(h, 'heure', 'heures')}` : `${months} mois`;
    }
    return `${months} mois ${plural(d, 'jour', 'jours')}`;
  }

  // >= 1 an : adaptatif
  const years = Math.floor(diff / MS_PER_YEAR);
  const remAfterYears = diff - years * MS_PER_YEAR;
  const months = Math.floor(remAfterYears / MS_PER_MONTH);
  const remAfterMonths = remAfterYears - months * MS_PER_MONTH;
  const d = Math.floor(remAfterMonths / MS_PER_DAY);

  const yearsStr = plural(years, 'an', 'ans');
  const daysStr = plural(d, 'jour', 'jours');

  if (months > 0) {
    // 1 an 5 mois 3 jours / 1 an 5 mois (jours à 0 : pas de « 0 jour »)
    return d > 0 ? `${yearsStr} ${months} mois ${daysStr}` : `${yearsStr} ${months} mois`;
  }
  // 1 an 12 jours (mois à 0 → jours) ; 1 an 0 jour → 1 an 5 heures
  if (d === 0) {
    const h = Math.floor(remAfterMonths / MS_PER_HOUR);
    return h > 0 ? `${yearsStr} ${plural(h, 'heure', 'heures')}` : yearsStr;
  }
  return `${yearsStr} ${daysStr}`;
}

// Tick toutes les secondes < 1 jour, sinon par minute
// 1.72 : version courte pour les listes de prises, où la ligne porte aussi le nom,
// la voie, le crayon et la poubelle — « 1 jour 20 heures » n'y tient plus.
export function formatDurationShort(timestamp, now = Date.now()) {
  if (!timestamp) return '—';
  const diff = Math.max(0, now - timestamp);
  if (diff < MS_PER_MIN) return `${Math.floor(diff / MS_PER_SEC)} s`;
  if (diff < MS_PER_HOUR) return `${Math.floor(diff / MS_PER_MIN)} min`;
  if (diff < MS_PER_DAY) {
    const h = Math.floor(diff / MS_PER_HOUR);
    const m = Math.floor((diff % MS_PER_HOUR) / MS_PER_MIN);
    return `${h} h ${String(m).padStart(2, '0')}`;
  }
  if (diff < MS_PER_MONTH) {
    const d = Math.floor(diff / MS_PER_DAY);
    return `${d} j ${Math.floor((diff % MS_PER_DAY) / MS_PER_HOUR)} h`;
  }
  if (diff < MS_PER_YEAR) {
    const mo = Math.floor(diff / MS_PER_MONTH);
    return `${mo} mois ${Math.floor((diff % MS_PER_MONTH) / MS_PER_DAY)} j`;
  }
  const y = Math.floor(diff / MS_PER_YEAR);
  return `${y} an${y > 1 ? 's' : ''} ${Math.floor((diff % MS_PER_YEAR) / MS_PER_MONTH)} mois`;
}

// 1.79 : la cadence suit ce que le texte affiche réellement, pas l'ancienneté de la prise.
// Avant, tout ce qui datait de moins de 24 h se rafraîchissait chaque seconde — y compris un
// « 2 h 05 » qui ne bouge qu'à la minute. Dans une liste, chaque ligne re-rendait 60 fois par
// minute pour rien. Le format long montre les secondes sous 1 h, le court sous 1 min.
export function getTickInterval(timestamp, now = Date.now(), court = false) {
  if (!timestamp) return 60_000;
  const diff = now - timestamp;
  const seuilSecondes = court ? MS_PER_MIN : MS_PER_HOUR;
  if (diff < seuilSecondes) return 1_000;
  // calé sur la prochaine frontière de minute : le texte change pile quand il doit changer
  return MS_PER_MIN - ((now - timestamp) % MS_PER_MIN) || MS_PER_MIN;
}
