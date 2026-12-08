// 1.81 : enregistreur de session, pour relier un à-coup à ce qui se passait à ce moment-là.
//
// Rien ne tourne tant qu'on n'a pas appuyé sur enregistrer : pas de journal de fond, pas de
// fichier qui grossit dans le dos. Pendant l'enregistrement on capture trois choses :
//   - les images par seconde, échantillonnées toutes les 250 ms
//   - tout ce qui passe par console.log / warn / error
//   - les repères posés dans l'app par marquer() : changement d'onglet, ouverture d'une
//     substance, saut du calendrier, changement d'échelle des cinétiques…
// Arrêt automatique à 60 s. Le texte reste en mémoire et dans AsyncStorage jusqu'au prochain
// enregistrement, pour pouvoir le copier après coup.
import { setJSON, getJSON } from './prefs';

const DUREE_MAX_MS = 60_000;
const PAS_MS = 250;
const MAX_LIGNES = 4000;        // garde-fou : un enregistrement ne peut pas enfler sans fin
const DELTA_FPS = 3;            // on ne réécrit les fps que s'ils bougent vraiment
const BATTEMENT_MS = 2000;      // …ou toutes les 2 s, pour garder un repère de temps
const CLE = 'almanac.perfLog';

let enCours = false;
let lignes = [];
let t0 = 0;
let raf = null;
let horloge = null;
let arretAuto = null;
let frames = 0;
let dernierFps = -99;
let dernierEcrit = 0;
let derniereImage = 0;
let pireImage = 0;        // la plus longue image de la fenêtre courante
const compteurs = new Map();   // nom de composant -> nombre de rendus
let consoleOrigine = null;
const abonnes = new Set();

const horodatage = () => `+${((Date.now() - t0) / 1000).toFixed(2).padStart(6, ' ')}s`;

function pousser(ligne) {
  if (!enCours) return;
  if (lignes.length >= MAX_LIGNES) return;
  lignes.push(ligne);
  if (lignes.length === MAX_LIGNES) lignes.push(`${horodatage()}  — plafond de ${MAX_LIGNES} lignes atteint —`);
}

// Repère posé par l'app. Sans enregistrement en cours, ne coûte qu'une comparaison.
export function marquer(quoi) {
  if (!enCours) return;
  try { pousser(`${horodatage()}  ACTION   ${quoi}`); } catch { /* le debug ne casse jamais l'app */ }
}

// Compteur de rendus d'un composant. Sert à prouver qu'un mémo fait son travail : si une liste
// de 8 lignes visibles affiche 400 rendus sur une minute, c'est qu'elle se refait sans raison.
export function compter(nom) {
  if (!enCours) return;
  try { compteurs.set(nom, (compteurs.get(nom) || 0) + 1); } catch { /* idem */ }
}

// Chronomètre une opération et n'écrit que si elle a vraiment coûté quelque chose.
export function chrono(nom, fn, seuilMs = 4) {
  if (!enCours) return fn();
  const t = Date.now();
  const r = fn();
  const d = Date.now() - t;
  if (d >= seuilMs) pousser(`${horodatage()}  DUREE    ${nom} : ${d} ms`);
  return r;
}

export function enregistrementEnCours() { return enCours; }

export function abonner(fn) { abonnes.add(fn); return () => abonnes.delete(fn); }
const prevenir = () => abonnes.forEach((f) => { try { f(enCours); } catch { /* vide */ } });

function brancherConsole() {
  consoleOrigine = { log: console.log, warn: console.warn, error: console.error };
  for (const niveau of ['log', 'warn', 'error']) {
    console[niveau] = (...args) => {
      try {
        const txt = args.map((a) => {
          if (typeof a === 'string') return a;
          if (a instanceof Error) return `${a.name}: ${a.message}`;
          try { return JSON.stringify(a); } catch { return String(a); }
        }).join(' ');
        pousser(`${horodatage()}  ${niveau.toUpperCase().padEnd(8)} ${txt.slice(0, 400)}`);
      } catch { /* on n'empêche jamais un log de s'afficher */ }
      consoleOrigine[niveau](...args);
    };
  }
}

function debrancherConsole() {
  if (!consoleOrigine) return;
  console.log = consoleOrigine.log;
  console.warn = consoleOrigine.warn;
  console.error = consoleOrigine.error;
  consoleOrigine = null;
}

export function demarrer() {
  if (enCours) return;
  enCours = true;
  lignes = [];
  compteurs.clear();
  t0 = Date.now();
  frames = 0;
  dernierFps = -99;
  dernierEcrit = 0;
  lignes.push(`# Almanac — enregistrement de session`);
  lignes.push(`# début ${new Date(t0).toLocaleString('fr-FR')} · échantillon ${PAS_MS} ms · arrêt auto ${DUREE_MAX_MS / 1000} s`);
  lignes.push('');
  brancherConsole();

  let depart = Date.now();
  // On mesure aussi la PIRE image de chaque fenêtre. Une moyenne de 52 fps peut cacher une
  // image unique à 200 ms, et c'est elle qu'on voit saccader — pas la moyenne.
  derniereImage = Date.now();
  pireImage = 0;
  const boucle = () => {
    if (!enCours) return;
    const t = Date.now();
    const ecart = t - derniereImage;
    derniereImage = t;
    if (ecart > pireImage) pireImage = ecart;
    frames += 1;
    raf = requestAnimationFrame(boucle);
  };
  raf = requestAnimationFrame(boucle);

  horloge = setInterval(() => {
    const now = Date.now();
    const ecoule = now - depart;
    const fps = ecoule > 0 ? Math.min(60, Math.round((frames * 1000) / ecoule)) : 0;
    frames = 0;
    depart = now;
    const pire = pireImage;
    pireImage = 0;
    const ecart = Math.abs(fps - dernierFps);
    // une image de plus de 100 ms est un à-coup visible, même si la moyenne reste correcte
    const acoup = pire >= 100;
    if (ecart >= DELTA_FPS || acoup || now - dernierEcrit >= BATTEMENT_MS) {
      const suffixe = acoup ? `   <<< image bloquée ${pire} ms` : (fps < 45 ? '   <<< chute' : '');
      pousser(`${horodatage()}  ${String(fps).padStart(2)} fps  pire ${String(pire).padStart(3)} ms${suffixe}`);
      dernierFps = fps;
      dernierEcrit = now;
    }
  }, PAS_MS);

  arretAuto = setTimeout(() => { arreter('arrêt automatique à 60 s'); }, DUREE_MAX_MS);
  prevenir();
}

export function arreter(raison = 'arrêt manuel') {
  if (!enCours) return;
  if (compteurs.size) {
    pousser('');
    pousser('# rendus par composant (sur la durée de l\'enregistrement)');
    for (const [nom, n] of [...compteurs.entries()].sort((a, b) => b[1] - a[1])) {
      pousser(`#   ${String(n).padStart(5)}  ${nom}`);
    }
    pousser('');
  }
  pousser(`${horodatage()}  — ${raison} —`);
  enCours = false;
  debrancherConsole();
  if (raf) { cancelAnimationFrame(raf); raf = null; }
  if (horloge) { clearInterval(horloge); horloge = null; }
  if (arretAuto) { clearTimeout(arretAuto); arretAuto = null; }
  setJSON(CLE, lignes.join('\n'));
  prevenir();
}

export function texte() { return lignes.join('\n'); }
export async function texteEnregistre() {
  if (lignes.length) return lignes.join('\n');
  return (await getJSON(CLE, '')) || '';
}
