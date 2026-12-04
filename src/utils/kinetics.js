// Moteur de courbe cinétique (1.64).
//
// Une prise = une courbe : début (rien), montée, plateau, descente, puis queue résiduelle.
// Amplitude 1 = dose habituelle de la cinétique. Plusieurs prises s'additionnent, sans plafond :
// le graphe représente la cinétique et non l'effet ressenti, et pour une cinétique linéaire la
// superposition est exacte. L'axe vertical s'adapte, avec un repère à 1.
//
// L'alcool fait exception : son élimination est d'ordre zéro, donc elle NE s'additionne pas.
// Trois verres mettent trois fois plus de temps à partir — d'où une réserve commune (brutLineaire).
import { BASE_BY_ID, ROUTE_LABELS } from '../data/kinetics';

export const RESIDU = 0.10;    // niveau où s'arrête la descente et où démarre la queue
export const AMPLI_MAX = 5;    // garde-fou contre une faute de frappe sur le dosage
export const AMPLI_MIN = 0.05;
export const CLEAR_H = 1.3;    // ordre zéro : une dose habituelle part en 1,3 h (0,15 g/L/h)
const QUEUE_FIN = 1 / 256;     // on arrête de tracer la queue sous ce niveau

// Montée et descente adoucies : une droite se voit immédiatement comme artificielle
const smooth = (u) => u * u * (3 - 2 * u);

// Part de la dose déjà absorbée (0 → 1 sur début + montée) — utilisée par l'ordre zéro
function absorbe(k, t) {
  if (t <= k.d) return 0;
  if (t >= k.d + k.m) return 1;
  return smooth((t - k.d) / k.m);
}

// Valeur normalisée d'une prise unique, t en minutes depuis la prise
export function valeur(k, t) {
  if (t < 0 || t < k.d) return 0;                            // début : rien de perceptible
  if (t < k.d + k.m) return smooth((t - k.d) / k.m);         // montée 0 → 1
  if (t < k.d + k.m + k.p) return 1;                         // plateau
  const finEffets = k.d + k.m + k.p + k.s;
  if (t < finEffets) {                                       // descente 1 → RESIDU
    const u = (t - (k.d + k.m + k.p)) / k.s;
    return RESIDU + (1 - RESIDU) * (1 - smooth(u));
  }
  const dt = t - finEffets;                                  // queue
  if (k.elim === 'lin') return Math.max(0, RESIDU * (1 - dt / (CLEAR_H * 60)));
  return RESIDU * Math.pow(2, -dt / (k.hl * 60));
}

// Durée totale à couvrir, queue comprise (minutes). Sert aussi à savoir jusqu'où remonter
// dans les prises passées pour dessiner une fenêtre.
export function dureeTotale(k) {
  const effets = k.d + k.m + k.p + k.s;
  if (k.elim === 'lin') return effets + CLEAR_H * 60;
  const n = Math.log2(RESIDU / QUEUE_FIN);                   // ~4,4 demi-vies
  return effets + Math.max(0, n) * k.hl * 60;
}

// Amplitude d'une prise : rapport au dosage habituel, 1 si dosage ou référence absents
export function amplitude(prise, k) {
  if (prise?.dosage == null || !k?.dose) return 1;
  const a = prise.dosage / k.dose;
  if (!Number.isFinite(a) || a <= 0) return 1;
  return Math.min(AMPLI_MAX, Math.max(AMPLI_MIN, a));
}

// Cumul des cinétiques exponentielles à l'instant ts (ms). prises = [{ timestamp, dosage, k }]
export function brut(prises, ts) {
  let s = 0;
  for (const p of prises) {
    if (!p.k) continue;
    s += amplitude(p, p.k) * valeur(p.k, (ts - p.timestamp) / 60000);
  }
  return s;
}

// Ordre zéro : réserve commune remplie par l'absorption de chaque prise, vidée à débit constant.
// pasMin : finesse de la simulation, en minutes.
export function brutLineaire(prises, t0, ts, pasMin = 2) {
  if (!prises.length) return 0;
  const debit = 1 / (CLEAR_H * 60);
  let pool = 0;
  let prec = Math.min(t0, ...prises.map((p) => p.timestamp)) - 1;
  const pas = pasMin * 60000;
  for (let t = prec; t <= ts; t += pas) {
    let entree = 0;
    for (const p of prises) {
      entree += amplitude(p, p.k)
        * (absorbe(p.k, (t - p.timestamp) / 60000) - absorbe(p.k, (prec - p.timestamp) / 60000));
    }
    pool = Math.max(0, pool + entree - debit * pasMin);
    prec = t;
  }
  return pool;
}

// Série de points pour le graphe, entre t0 et t1 (ms)
export function serie(prises, t0, t1, nbPoints = 240) {
  const pas = (t1 - t0) / nbPoints;
  const lin = prises.filter((p) => p.k?.elim === 'lin');
  const exp = prises.filter((p) => p.k && p.k.elim !== 'lin');
  const pts = [];
  for (let i = 0; i <= nbPoints; i++) {
    const ts = t0 + i * pas;
    pts.push({ ts, v: brut(exp, ts) + (lin.length ? brutLineaire(lin, t0, ts) : 0) });
  }
  return pts;
}

// Maximum d'une série, pour l'échelle verticale (plancher à 1 = dose habituelle)
export function maxSerie(pts) {
  let m = 1;
  for (const p of pts) if (p.v > m) m = p.v;
  return m;
}

// ---- Identifiants ----
// 'base:<id>' pour une cinétique livrée, 'custom:<id>' pour une perso.

export function resolveKinetic(kid, customKinetics = []) {
  if (!kid) return null;
  if (kid.startsWith('base:')) return BASE_BY_ID[kid.slice(5)] || null;
  if (kid.startsWith('custom:')) {
    const id = kid.slice(7);
    return customKinetics.find((k) => k.id === id) || null;
  }
  return null;
}

export function kineticLabel(kid, customKinetics = []) {
  const k = resolveKinetic(kid, customKinetics);
  if (!k) return null;
  if (kid.startsWith('custom:')) return k.name;
  return ROUTE_LABELS[k.route] || k.route;   // dans une substance, la voie suffit
}

// Deux cinétiques perso sont « identiques » si leurs valeurs le sont (le nom et l'id diffèrent
// d'un appareil à l'autre) — utilisé à l'import pour ne pas dupliquer.
export function memeCinetique(a, b) {
  return ['d', 'm', 'p', 's', 'hl', 'elim', 'dose', 'unit'].every((f) => a?.[f] === b?.[f]);
}

// Fenêtre adaptée à un jeu de cinétiques : assez large pour montrer la plus longue,
// bornée pour rester lisible. Renvoie une durée en ms.
export function fenetreAdaptee(ks) {
  const H = 3600000;
  if (!ks.length) return 24 * H;
  const maxEffets = Math.max(...ks.map((k) => k.d + k.m + k.p + k.s));
  const h = (maxEffets / 60) * 2.5;
  if (h <= 3) return 3 * H;
  if (h <= 6) return 6 * H;
  if (h <= 12) return 12 * H;
  if (h <= 24) return 24 * H;
  if (h <= 48) return 48 * H;
  return 7 * 24 * H;
}

export const FENETRES = [
  { h: 3, label: '3 h' }, { h: 6, label: '6 h' }, { h: 12, label: '12 h' },
  { h: 24, label: '24 h' }, { h: 48, label: '48 h' }, { h: 168, label: '7 j' },
];
