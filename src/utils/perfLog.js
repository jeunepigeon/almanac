// 1.86 : enregistreur de session, remis seul après le plantage de 1.81/1.82.
//
// Règles que je m'impose ici, parce qu'on ne sait toujours pas ce qui avait planté :
//   - aucun module natif touché au chargement du fichier ;
//   - aucune dépendance en dehors de prefs, déjà utilisé partout ailleurs ;
//   - chaque fonction publique enveloppée : le debug ne doit jamais faire tomber l'app.
//
// Rien ne tourne tant qu'on n'a pas appuyé sur enregistrer : pas de journal de fond.
// Pendant l'enregistrement on capture les images par seconde, la pire image de chaque
// fenêtre, et tout ce qui passe par console.log / warn / error. Arrêt automatique à 60 s.
import { setJSON, getJSON } from './prefs';
import { JS_VERSION } from '../version';

const DUREE_MAX_MS = 60_000;
const PAS_MS = 250;
const MAX_LIGNES = 4000;
const DELTA_FPS = 3;
const BATTEMENT_MS = 2000;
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
let pireImage = 0;
let consoleOrigine = null;
const abonnes = new Set();
const compteurs = new Map();   // nom de composant -> nombre de rendus

const horodatage = () => `+${((Date.now() - t0) / 1000).toFixed(2).padStart(6, ' ')}s`;

function pousser(ligne) {
  if (!enCours || lignes.length >= MAX_LIGNES) return;
  lignes.push(ligne);
}

export function marquer(quoi) {
  if (!enCours) return;
  try { pousser(`${horodatage()}  ACTION   ${quoi}`); } catch { /* jamais fatal */ }
}

// Chronomètre une opération et n'écrit que si elle a coûté quelque chose de visible.
// Hors enregistrement, ne coûte qu'une comparaison avant d'exécuter la fonction telle quelle.
export function chrono(nom, fn, seuilMs = 8) {
  if (!enCours) return fn();
  const t = Date.now();
  const r = fn();
  const d = Date.now() - t;
  if (d >= seuilMs) { try { pousser(`${horodatage()}  DUREE    ${nom} : ${d} ms`); } catch { /* vide */ } }
  return r;
}

// Variante asynchrone : pour ce qui traverse le pont natif, comme SQLite.
export async function chronoAsync(nom, fn, seuilMs = 8) {
  if (!enCours) return fn();
  const t = Date.now();
  const r = await fn();
  const d = Date.now() - t;
  if (d >= seuilMs) { try { pousser(`${horodatage()}  DUREE    ${nom} : ${d} ms`); } catch { /* vide */ } }
  return r;
}

// Mesure le temps jusqu'à la PROCHAINE image. Appelée juste après une mise à jour du state,
// elle capture tout ce que le chronomètre synchrone rate : le rendu React et la mise à jour
// des vues natives, qui se produisent après la fin de la fonction en cours.
export function mesurerRendu(nom, seuilMs = 16) {
  if (!enCours) return;
  const t = Date.now();
  // 1.97 : photo des compteurs avant, photo après. La différence dit exactement quels
  // composants se sont redessinés pendant ce laps, et combien de fois — au lieu d'un total
  // de session où les écritures et le défilement du calendrier sont mélangés.
  const avant = new Map(compteurs);
  requestAnimationFrame(() => {
    const d = Date.now() - t;
    if (!enCours || d < seuilMs) return;
    const diff = [];
    for (const [cle, n] of compteurs) {
      const delta = n - (avant.get(cle) || 0);
      if (delta > 0) diff.push(`${cle}×${delta}`);
    }
    try {
      pousser(`${horodatage()}  RENDU    ${nom} : ${d} ms`);
      if (diff.length) pousser(`${horodatage()}           pendant : ${diff.join('  ')}`);
    } catch { /* vide */ }
  });
}

// Compte les rendus d'un composant. Supprimée par accident en 1.97 lors d'un remplacement
// de bloc trop large : une douzaine de composants l'appellent, l'app rendait un écran gris.
export function compter(nom) {
  if (!enCours) return;
  try { compteurs.set(nom, (compteurs.get(nom) || 0) + 1); } catch { /* vide */ }
}

export function enregistrementEnCours() { return enCours; }

export function abonner(fn) {
  abonnes.add(fn);
  return () => abonnes.delete(fn);
}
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
        pousser(`${horodatage()}  ${niveau.toUpperCase().padEnd(6)} ${txt.slice(0, 400)}`);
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
  try {
    enCours = true;
    lignes = [];
    compteurs.clear();
    t0 = Date.now();
    frames = 0;
    dernierFps = -99;
    dernierEcrit = 0;
    derniereImage = Date.now();
    pireImage = 0;
    lignes.push('# Almanac — enregistrement de session');
    lignes.push(`# version ${JS_VERSION} · début ${new Date(t0).toLocaleString('fr-FR')} · échantillon ${PAS_MS} ms · arrêt auto ${DUREE_MAX_MS / 1000} s`);
    lignes.push('');
    brancherConsole();

    let depart = Date.now();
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
      // une image de plus de 100 ms est un à-coup visible, même si la moyenne reste correcte
      const acoup = pire >= 100;
      if (Math.abs(fps - dernierFps) >= DELTA_FPS || acoup || now - dernierEcrit >= BATTEMENT_MS) {
        const suffixe = acoup ? `   <<< image bloquée ${pire} ms` : (fps < 45 ? '   <<< chute' : '');
        pousser(`${horodatage()}  ${String(fps).padStart(2)} fps  pire ${String(pire).padStart(3)} ms${suffixe}`);
        dernierFps = fps;
        dernierEcrit = now;
      }
    }, PAS_MS);

    arretAuto = setTimeout(() => arreter('arrêt automatique à 60 s'), DUREE_MAX_MS);
    prevenir();
  } catch (e) {
    enCours = false;
    debrancherConsole();
    prevenir();
  }
}

export function arreter(raison = 'arrêt manuel') {
  if (!enCours) return;
  try {
    if (compteurs.size) {
      pousser('');
      pousser('# rendus par composant');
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
    const txt = lignes.join('\n');
    setJSON(CLE, txt);
    copier(txt);
  } catch { /* vide */ }
  prevenir();
}

// 1.95 : à la fin d'un enregistrement, manuel ou automatique, le texte part directement dans
// le presse-papier et Android affiche un petit message éphémère. Pas de modale : on vient de
// mesurer des à-coups, ce n'est pas le moment d'en provoquer un.
// Les deux modules natifs sont chargés à l'usage et sous try : celui du presse-papier lève une
// exception s'il n'est pas lié dans l'APK, et ça ne doit jamais faire tomber l'app.
function copier(txt) {
  try {
    // eslint-disable-next-line global-require
    const RN = require('react-native');
    RN.Clipboard.setString(txt);
    const n = txt.split('\n').length;
    if (RN.Platform.OS === 'android' && RN.ToastAndroid) {
      RN.ToastAndroid.show(`${n} lignes copiées`, RN.ToastAndroid.SHORT);
    }
  } catch { /* le presse-papier reste accessible depuis Paramètres › Debug */ }
}

export async function texteEnregistre() {
  try {
    if (lignes.length) return lignes.join('\n');
    return (await getJSON(CLE, '')) || '';
  } catch { return ''; }
}
