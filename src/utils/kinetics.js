// Moteur de courbe cinétique (1.67).
//
// Une prise = début (rien), montée, plateau, puis décroissance. Après le plateau la courbe suit
// la demi-vie, sans plancher : le plancher à 10 % des versions précédentes créait un mur visible
// au moment où la queue prenait le relais, et écrasait les cinétiques à demi-vie longue — la
// méthadone disparaissait en une journée alors qu'elle tient trois jours.
//
// Deux réglages portés par la cinétique :
//   drop — pendant la durée de descente, la décroissance va N fois plus vite que la demi-vie.
//     C'est la phase de distribution. Réservé aux benzodiazépines (drop: 5), 1 ailleurs.
//   sat — saturation du redose. Une dose prise alors qu'il reste quelque chose compte moins,
//     et plus il en reste, moins elle compte. Redoser trois heures après le début d'un trip
//     n'en double pas la hauteur, ça le prolonge. Défaut SAT_DEFAUT, ajustable par cinétique.
//
// Toute prise vaut 1 : le dosage saisi ne met pas la courbe à l'échelle (voir 1.65).
import { BASE_BY_ID, ID_MIGRATION, ROUTE_LABELS } from '../data/kinetics';

export const SAT_DEFAUT = 0.5;   // saturation du redose
export const AMP_MIN = 0.15;     // une dose de plus compte toujours au moins ça
export const CLEAR_H = 1.3;      // ordre zéro : une dose part en 1,3 h (0,15 g/L/h)
const QUEUE_FIN = 1 / 64;        // on arrête de tracer sous ce niveau

// Montée adoucie : une droite se voit immédiatement comme artificielle
const smooth = (u) => u * u * (3 - 2 * u);

// Part de la dose déjà absorbée (0 → 1 sur début + montée) — utilisée par l'ordre zéro
function absorbe(k, t) {
  if (t <= k.d) return 0;
  if (t >= k.d + k.m) return 1;
  return smooth((t - k.d) / k.m);
}

// Valeur d'une prise unique, t en minutes depuis la prise, pic à 1
export function valeur(k, t) {
  if (t < 0 || t < k.d) return 0;                       // début : rien de perceptible
  if (t < k.d + k.m) return smooth((t - k.d) / k.m);    // montée 0 → 1
  const finPlateau = k.d + k.m + k.p;
  if (t < finPlateau) return 1;                         // plateau
  const hl = k.hl * 60;
  if (k.elim === 'lin') {                               // alcool : décroissance constante
    return Math.max(0, 1 - (t - finPlateau) / (CLEAR_H * 60));
  }
  const drop = k.drop || 1;
  const finEffets = finPlateau + k.s;
  if (t < finEffets) return Math.pow(2, -((t - finPlateau) * drop) / hl);
  // Après les effets, la demi-vie seule, en repartant du niveau atteint
  const seuil = Math.pow(2, -(k.s * drop) / hl);
  return seuil * Math.pow(2, -(t - finEffets) / hl);
}

// Durée totale à couvrir, queue comprise (minutes)
export function dureeTotale(k) {
  const effets = k.d + k.m + k.p + k.s;
  if (k.elim === 'lin') return k.d + k.m + k.p + CLEAR_H * 60;
  const seuil = Math.pow(2, -(k.s * (k.drop || 1)) / (k.hl * 60));
  if (seuil <= QUEUE_FIN) return effets;
  return effets + Math.log2(seuil / QUEUE_FIN) * k.hl * 60;
}

// Amplitude d'une prise : réduite par ce qui est déjà présent au moment où on la prend.
// prises doit être trié par timestamp croissant.
export function amplitudes(prises) {
  const amp = [];
  for (let i = 0; i < prises.length; i++) {
    const k = prises[i].k;
    if (!k) { amp.push(0); continue; }
    let present = 0;
    for (let j = 0; j < i; j++) {
      if (!prises[j].k) continue;
      present += amp[j] * valeur(prises[j].k, (prises[i].timestamp - prises[j].timestamp) / 60000);
    }
    const sat = k.sat ?? SAT_DEFAUT;
    amp.push(Math.max(AMP_MIN, 1 - sat * present));
  }
  return amp;
}

// Cumul des cinétiques exponentielles à l'instant ts (ms)
export function brut(prises, ts, amp) {
  let s = 0;
  for (let i = 0; i < prises.length; i++) {
    if (!prises[i].k) continue;
    s += amp[i] * valeur(prises[i].k, (ts - prises[i].timestamp) / 60000);
  }
  return s;
}

// Ordre zéro : réserve commune remplie par l'absorption, vidée à débit constant. L'alcool ne
// superpose pas — trois verres mettent trois fois plus de temps à partir qu'un seul.
export function brutLineaire(prises, amp, t0, ts, pasMin = 2) {
  if (!prises.length) return 0;
  const debit = 1 / (CLEAR_H * 60);
  let pool = 0;
  let prec = Math.min(t0, ...prises.map((p) => p.timestamp)) - 1;
  const pas = pasMin * 60000;
  for (let t = prec; t <= ts; t += pas) {
    let entree = 0;
    for (let i = 0; i < prises.length; i++) {
      entree += amp[i] * (absorbe(prises[i].k, (t - prises[i].timestamp) / 60000)
        - absorbe(prises[i].k, (prec - prises[i].timestamp) / 60000));
    }
    pool = Math.max(0, pool + entree - debit * pasMin);
    prec = t;
  }
  return pool;
}

// Série de points pour le graphe, entre t0 et t1 (ms)
export function serie(prises, t0, t1, nbPoints = 240) {
  const tri = [...prises].sort((a, b) => a.timestamp - b.timestamp);
  const amp = amplitudes(tri);
  const lin = []; const ampLin = [];
  const exp = []; const ampExp = [];
  tri.forEach((p, i) => {
    if (!p.k) return;
    if (p.k.elim === 'lin') { lin.push(p); ampLin.push(amp[i]); }
    else { exp.push(p); ampExp.push(amp[i]); }
  });
  const pas = (t1 - t0) / nbPoints;
  const pts = [];
  for (let i = 0; i <= nbPoints; i++) {
    const ts = t0 + i * pas;
    pts.push({ ts, v: brut(exp, ts, ampExp) + (lin.length ? brutLineaire(lin, ampLin, t0, ts) : 0) });
  }
  return pts;
}

// Maximum d'une série, pour l'échelle verticale (plancher à 1 = une prise)
export function maxSerie(pts) {
  let m = 1;
  for (const p of pts) if (p.v > m) m = p.v;
  return m;
}

// ---- Identifiants ----
// 'base:<id>' pour une cinétique livrée, 'custom:<id>' pour une perso.

export function resolveKinetic(kid, customKinetics = []) {
  if (!kid) return null;
  if (kid.startsWith('base:')) {
    const id = kid.slice(5);
    // 1.67 : quelques voies ont été corrigées, les prises pointent encore sur l'ancien nom
    return BASE_BY_ID[id] || BASE_BY_ID[ID_MIGRATION[id]] || null;
  }
  if (kid.startsWith('custom:')) {
    const id = kid.slice(7);
    return customKinetics.find((k) => k.id === id) || null;
  }
  return null;
}

// Identifiant à enregistrer : la forme à jour, pour que les anciennes prises convergent
export function canonKinetic(kid) {
  if (!kid || !kid.startsWith('base:')) return kid;
  const id = kid.slice(5);
  return ID_MIGRATION[id] ? `base:${ID_MIGRATION[id]}` : kid;
}

export function kineticLabel(kid, customKinetics = []) {
  const k = resolveKinetic(kid, customKinetics);
  if (!k) return null;
  if (kid.startsWith('custom:')) return k.name;
  return ROUTE_LABELS[k.route] || k.route;   // dans une substance, la voie suffit
}

// Deux cinétiques perso sont « identiques » si leurs valeurs le sont — utilisé à l'import
export function memeCinetique(a, b) {
  return ['d', 'm', 'p', 's', 'hl', 'elim'].every((f) => a?.[f] === b?.[f]);
}

export const FENETRES = [
  { h: 3, label: '3 h' }, { h: 6, label: '6 h' }, { h: 12, label: '12 h' },
  { h: 24, label: '24 h' }, { h: 48, label: '48 h' }, { h: 168, label: '7 j' },
];
