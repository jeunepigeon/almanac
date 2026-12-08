import { create } from 'zustand';
import {
  dbGetSubstances,
  dbCreateSubstance,
  dbUpdateSubstance,
  dbDeleteSubstance,
  dbArchiveSubstance,
  dbRestoreSubstance,
  dbFindSubstanceByName,
  dbGetLastTimestampBySubstance,
  dbGetLastTimestampFor,
  dbGetAllConsumptions,
  dbCreateConsumption,
  dbUpdateConsumption,
  dbDeleteConsumption,
  dbGetConsumptionsBySubstance,
  dbWipeAll,
  dbReorderSubstances,
  dbGetAllSnapshots,
  dbDeleteSnapshot,
  dbMarkSnapshotsConsulted,
  dbInsertSubstanceRaw,
  dbInsertConsumptionRaw,
} from '../db';
import { createSnapshot, makeUniqueSnapshotName, fmtDateTiret, fmtDateTiretHM, parseSnapshot } from '../utils/snapshots';

// Normalise un nom de substance pour matching lors de la fusion (trim + lowercase)
function normalizeName(name) {
  return (name || '').trim().toLowerCase();
}
import { dbGetSnapshotData } from '../db';
import * as Crypto from 'expo-crypto';
import { getJSON, setJSON } from '../utils/prefs';
import { canonKinetic, memeCinetique, resolveKinetic } from '../utils/kinetics';
import { formatDayKey } from '../utils/dates';
import { marquer, chrono, chronoAsync, mesurerRendu } from '../utils/perfLog';

// --- Stock central des prises (1.31) ---
// Toutes les prises sont lues UNE fois (au chargement), puis tenues à jour en mémoire à chaque
// ajout / modification / suppression. Chaque prise porte sa clé de jour (dayKey « AAAA-MM-JJ »)
// calculée une seule fois. Plus de rechargements complets de la base par les écrans.
export const EMPTY_LIST = [];
const SAFETY_PREFIXES = ['avant-import-', 'avant-restauration-', 'avant-fusion-'];
const SAFETY_KEEP = 10; // référence stable (un sélecteur qui renvoie [] neuf ferait boucler le rendu)
const byTsDesc = (a, b) => b.timestamp - a.timestamp;
// Deux listes de sauvegardes identiques (mêmes lignes, même état « consultée ») ?
function sameSnapshotList(a = [], b = []) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || !!a[i].consulted !== !!b[i].consulted || a[i].name !== b[i].name
      || a[i].cons_count !== b[i].cons_count) return false;
  }
  return true;
}
function withDayKey(c) { return { ...c, dayKey: formatDayKey(c.timestamp) }; }
function indexConsumptions(all) {
  const bySub = {};
  const last = {};
  for (const c of all) { // `all` trié du plus récent au plus ancien
    const sid = c.substanceId;
    (bySub[sid] || (bySub[sid] = [])).push(c);
    if (last[sid] == null) last[sid] = c.timestamp;
  }
  return { bySub, last };
}

const COLOR_BANNERS_KEY = 'almanac.colorBanners';
const NOTIF_RULES_KEY = 'almanac.notifRules';
const APP_LOCK_KEY = 'almanac.appLock';
const SOBRE_BANNER_KEY = 'almanac.sobreBanner';     // 1.40 : bandeau « Sobre de tout » affiché ?
const EXTRA_COUNTERS_KEY = 'almanac.extraCounters'; // 1.40 : compteurs ajoutés sous « Sobre depuis »
const CUSTOM_BANNERS_KEY = 'almanac.customBanners'; // 1.41 : bandeaux personnalisés [{ id, name, subIds }]
const BANNER_COLUMNS_KEY = 'almanac.bannerColumns'; // 1.48 : bandeaux sur 1 ou 2 colonnes
const CUSTOM_KINETICS_KEY = 'almanac.customKinetics'; // 1.64 : cinétiques perso [{ id, name, d, m, p, s, hl, elim, dose, unit, from }]
const PERF_OVERLAY_KEY = 'almanac.perfOverlay';       // 1.80 : compteur de performance (debug)
const SUB_KINETICS_KEY = 'almanac.subKinetics';       // 1.64 : { [subId]: { ids: ['base:…'], fav: 'base:…' | null } }

// Notifications de paliers (1.25). Une règle = { target: 'all' | 'color' | 'sub', key, palier }
// 1.41 : + 'custom' (key = id du bandeau personnalisé) et 'record' (key null, palier 'record')
//  - key : null pour 'all', la couleur pour 'color', l'id de substance pour 'sub'
//  - palier : '24h' | '48h' | '7d' | '15d' | 'monthly'
export const notifRuleId = (r) => `${r.target}:${r.key || ''}:${r.palier}`;
function normalizeRules(list) {
  const seen = new Set();
  const out = [];
  for (const r of Array.isArray(list) ? list : []) {
    if (!r || !r.target || !r.palier) continue;
    const noKey = r.target === 'all' || r.target === 'record';
    const rule = { target: r.target, key: noKey ? null : (r.key || null), palier: r.palier };
    if (!noKey && !rule.key) continue;
    const id = notifRuleId(rule);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(rule);
  }
  return out;
}

// Applique un changement aux listes d'une substance + liste globale, retrie, recalcule sa dernière prise
function applyConsumptionChange(state, substanceId, updateSubList, updateAll) {
  return chrono('store : recalcul après écriture', () => appliquerChangement(state, substanceId, updateSubList, updateAll));
}

function appliquerChangement(state, substanceId, updateSubList, updateAll) {
  const list = updateSubList(state.consumptionsBySubstance[substanceId] || []).sort(byTsDesc);
  const bySub = { ...state.consumptionsBySubstance, [substanceId]: list };
  const lastTimestamps = { ...state.lastTimestamps };
  if (list.length > 0) lastTimestamps[substanceId] = list[0].timestamp;
  else { delete lastTimestamps[substanceId]; delete bySub[substanceId]; }
  return {
    consumptionsBySubstance: bySub,
    allConsumptions: updateAll(state.allConsumptions).sort(byTsDesc),
    lastTimestamps,
  };
}

export const useStore = create((set, get) => ({
  substances: [],
  archivedSubstances: [],
  lastTimestamps: {},
  consumptionsBySubstance: {},
  allConsumptions: [],        // toutes les prises, de la plus récente à la plus ancienne
  consumptionsLoaded: false,
  snapshots: [],
  hasUnconsultedSnapshots: false,
  // Signal pour switcher vers Global > Stats depuis n'importe quel écran
  // (incrément d'un tick pour déclencher useEffect)
  gotoGlobalStatsTick: 0,
  requestGotoGlobalStats: () => set((s) => ({ gotoGlobalStatsTick: s.gotoGlobalStatsTick + 1 })),
  pagerLocked: false,
  // 1.50 — Ouvrir une substance : ses pages remplacent Global à droite de la liste (MainScreen).
  // opts : { focusDate, notifFlash, from: 'list' | 'global' }
  subRequest: null,
  openSubstance: (id, opts = {}) => set({ subRequest: { id, ...opts, tick: Date.now() } }),
  setPagerLocked: (locked) => set({ pagerLocked: !!locked }),

  // 1.32 : mode réorganisation gardé dans le store (et non dans l'état local de la page) :
  // il survit à un éventuel remontage de la page Substances (suppression, couleur, icône…)
  reorderMode: false,
  setReorderMode: (on) => set({ reorderMode: !!on }),
  // 1.80 : compteur de performance (Paramètres › Debug)
  // 1.104 : vrai pendant le stress test — l'app se pilote toute seule, les touches de
  // l'utilisateur viendraient fausser la mesure
  stressEnCours: false,
  setStressEnCours: (on) => set({ stressEnCours: !!on }),
  perfOverlay: false,
  setPerfOverlay: (on) => { set({ perfOverlay: !!on }); setJSON(PERF_OVERLAY_KEY, !!on); },
  // 1.50 : « Terminé » de la barre (posée dans l'en-tête principal) → la liste enregistre et sort
  listFinishTick: 0,
  requestListFinish: () => set((s) => ({ listFinishTick: s.listFinishTick + 1 })),
  // Debug : nombre de montages de la page Substances depuis le lancement (1 = normal)
  substancesPageMounts: 0,
  bumpSubstancesPageMounts: () => set((s) => ({ substancesPageMounts: s.substancesPageMounts + 1 })),

  // Écran de verrouillage affiché ? (le message de mise à jour attend le déverrouillage)
  lockActive: false,
  setLockActive: (v) => set({ lockActive: !!v }),
  // Message « mis à jour » affiché ? (le flash d'un tap sur notification attend sa fermeture)
  // 1.34 — Debug : trace horodatée du dernier tap sur une notification (tap → page → flash)
  notifTrace: [],
  traceNotif: (step, info = '', reset = false) => set((s) => {
    const e = { at: Date.now(), step, info };
    const list = reset ? [e] : [...s.notifTrace, e].slice(-24);
    return { notifTrace: list };
  }),

  updateNoticeOpen: false,
  setUpdateNoticeOpen: (v) => set({ updateNoticeOpen: !!v }),

  // --- Notifications (1.25) ---
  notifRules: [],
  setNotifRules: (list) => {
    const next = normalizeRules(list);
    set({ notifRules: next });
    setJSON(NOTIF_RULES_KEY, next);
  },
  addNotifRule: (rule) => get().setNotifRules([...get().notifRules, rule]),
  removeNotifRule: (rule) => get().setNotifRules(get().notifRules.filter((r) => notifRuleId(r) !== notifRuleId(rule))),
  // Import / restauration : ajoute les règles absentes (les doublons sont ignorés)
  mergeNotifRules: (list = []) => {
    get().setNotifRules([...get().notifRules, ...list]);
    get().ensureBannersForRules();
  },

  // 1.40 : une notification « toutes » ou de catégorie vit SUR son bandeau (cloche à gauche).
  // Règles sans bandeau (anciennes versions, import, restauration) → le bandeau est (ré)activé,
  // pour ne perdre aucune notification. Les catégories dissoutes sont nettoyées par pruneOrphans.
  ensureBannersForRules: () => {
    const { substances, colorBanners, notifRules } = get();
    const count = {};
    for (const sub of substances) count[sub.color] = (count[sub.color] || 0) + 1;
    // 1.51 : « Sobre de tout » ne dépend plus des notifications (automatique dès 2 substances)
    const missing = [...new Set(notifRules
      .filter((r) => r.target === 'color' && (count[r.key] || 0) >= 2 && !colorBanners.includes(r.key))
      .map((r) => r.key))];
    missing.forEach((c) => get().addColorBanner(c));
    if (notifRules.some((r) => r.target === 'record') && !get().colorBanners.includes('record')) get().addColorBanner('record');
  },

  // 1.41 — Bandeaux personnalisés : « Sobre de <nom> depuis » sur un groupe de substances (≥ 2).
  // Ils vivent dans la liste des bandeaux (colorBanners) sous l'entrée `custom:<id>`.
  customBanners: [],
  saveCustomBanners: (list) => { set({ customBanners: list }); setJSON(CUSTOM_BANNERS_KEY, list); },

  // ---- Cinétiques (1.64) ----
  // Les perso vivent hors base, comme les bandeaux personnalisés, et partent dans les sauvegardes.
  customKinetics: [],
  subKinetics: {},
  saveCustomKinetics: (list) => { set({ customKinetics: list }); setJSON(CUSTOM_KINETICS_KEY, list); },
  saveSubKinetics: (map) => { set({ subKinetics: map }); setJSON(SUB_KINETICS_KEY, map); },

  addCustomKinetic: (k) => {
    const id = `ck_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const created = { ...k, id, createdAt: Date.now() };
    get().saveCustomKinetics([...get().customKinetics, created]);
    return created;
  },
  updateCustomKinetic: (id, fields) => {
    get().saveCustomKinetics(get().customKinetics.map((k) => (k.id === id ? { ...k, ...fields } : k)));
  },
  removeCustomKinetic: (id) => {
    const kid = `custom:${id}`;
    get().saveCustomKinetics(get().customKinetics.filter((k) => k.id !== id));
    // Détache partout ; les prises gardent leur kineticId, elles ne tracent simplement plus
    const map = { ...get().subKinetics };
    for (const sid of Object.keys(map)) {
      const e = map[sid];
      if (!e?.ids?.includes(kid)) continue;
      map[sid] = { ids: e.ids.filter((x) => x !== kid), fav: e.fav === kid ? null : e.fav };
    }
    get().saveSubKinetics(map);
  },

  kineticsOf: (subId) => get().subKinetics[subId]?.ids || [],
  favKineticOf: (subId) => get().subKinetics[subId]?.fav || null,

  // 1.67 : la base valide d'un coup la liste complète, au lieu d'accoler ligne par ligne
  setKinetics: (subId, rawIds) => {
    const e = get().subKinetics[subId] || { ids: [], fav: null };
    // on range toujours la forme à jour des identifiants (voies corrigées en 1.67)
    const ids = [...new Set(rawIds.map(canonKinetic))];
    const favCanon = canonKinetic(e.fav);
    const fav = ids.includes(favCanon) ? favCanon : (ids[0] || null);
    get().saveSubKinetics({ ...get().subKinetics, [subId]: { ids, fav } });
  },

  attachKinetic: (subId, kid) => {
    const e = get().subKinetics[subId] || { ids: [], fav: null };
    if (e.ids.includes(kid)) return;
    // 1.65 : la première accolée devient la favorite, sinon une prise n'en reçoit aucune
    const fav = e.fav || (e.ids.length === 0 ? kid : null);
    get().saveSubKinetics({ ...get().subKinetics, [subId]: { ids: [...e.ids, kid], fav } });
  },
  detachKinetic: (subId, kid) => {
    const e = get().subKinetics[subId];
    if (!e) return;
    get().saveSubKinetics({
      ...get().subKinetics,
      [subId]: { ids: e.ids.filter((x) => x !== kid), fav: e.fav === kid ? null : e.fav },
    });
  },
  setFavKinetic: (subId, kid) => {
    const e = get().subKinetics[subId] || { ids: [], fav: null };
    get().saveSubKinetics({ ...get().subKinetics, [subId]: { ...e, fav: e.fav === kid ? null : kid } });
  },
  // Nombre de prises qui utilisent une cinétique (avertissement avant suppression)
  countUsing: (kid) => get().allConsumptions.filter((c) => c.kineticId === kid).length,

  // Fusion à l'import (règle C11) : une perso identique n'est pas réimportée ; une perso
  // différente qui porte un nom déjà pris arrive sous « nom (2) ». Renvoie la table de
  // correspondance ancien identifiant → nouveau, pour rerouter les prises et les rattachements.
  mergeKinetics: (importees = [], subMap = {}, idMap = {}) => {
    const map = {};
    if (Array.isArray(importees) && importees.length) {
      const courantes = [...get().customKinetics];
      for (const k of importees) {
        if (!k?.id) continue;
        const identique = courantes.find((e) => memeCinetique(e, k));
        if (identique) { map[`custom:${k.id}`] = `custom:${identique.id}`; continue; }
        let nom = (k.name || 'Cinétique').trim();
        if (courantes.some((e) => e.name === nom)) {
          let n = 2;
          while (courantes.some((e) => e.name === `${nom} (${n})`)) n += 1;
          nom = `${nom} (${n})`;
        }
        const nouvelle = { ...k, name: nom };
        courantes.push(nouvelle);
        map[`custom:${k.id}`] = `custom:${k.id}`;
      }
      get().saveCustomKinetics(courantes);
    }
    // Rattachements : on route les identifiants et on ne garde que ce qui existe
    if (subMap && typeof subMap === 'object') {
      const perso = get().customKinetics;
      const vivante = (kid) => !!resolveKinetic(map[kid] ?? kid, perso);
      const next = { ...get().subKinetics };
      for (const [sid, e] of Object.entries(subMap)) {
        const dest = idMap[sid] ?? sid;
        const ids = (e?.ids || []).map((kid) => map[kid] ?? kid).filter(vivante);
        if (!ids.length) continue;
        const dejaLa = next[dest] || { ids: [], fav: null };
        const fusion = [...dejaLa.ids];
        for (const kid of ids) if (!fusion.includes(kid)) fusion.push(kid);
        const favImp = e?.fav ? (map[e.fav] ?? e.fav) : null;
        next[dest] = { ids: fusion, fav: dejaLa.fav || (vivante(favImp) ? favImp : null) };
      }
      get().saveSubKinetics(next);
    }
    return map;
  },
  createCustomBanner: (name, subIds) => {
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    get().saveCustomBanners([...get().customBanners, { id, name: name.trim(), subIds }]);
    get().addColorBanner(`custom:${id}`);
    return id;
  },
  updateCustomBanner: (id, fields) => {
    get().saveCustomBanners(get().customBanners.map((b) => (b.id === id ? { ...b, ...fields } : b)));
    get().pruneOrphans();
  },
  deleteCustomBanner: (id) => {
    get().saveCustomBanners(get().customBanners.filter((b) => b.id !== id));
    get().removeColorBanner(`custom:${id}`);
  },

  // 1.40 — Bandeau « Sobre de tout » activable. Le retirer retire aussi ses notifications.
  // 1.48 : c'est un bandeau comme les autres → entrée '__sobre' dans colorBanners (déplaçable,
  // ajouté en bas quand on le réactive). `sobreBanner` reste tenu à jour pour le reste du code.
  // 1.51 : AUTOMATIQUE — affiché dès 2 substances, masqué en dessous (avec ses notifications :
  // pas de bandeau = pas de notification). Plus de poubelle ni d'entrée dans le « + », toujours déplaçable.
  // Réapparaît en tête de la liste des bandeaux.
  sobreBanner: false,
  syncSobre: () => {
    const { substances, colorBanners } = get();
    const on = substances.length >= 2;
    const has = colorBanners.includes('__sobre');
    if (on && !has) get().saveColorBanners(['__sobre', ...colorBanners]);
    else if (!on && has) get().removeColorBanner('__sobre');
    else if (!on) {
      const rules = get().notifRules.filter((r) => r.target !== 'all');
      if (rules.length !== get().notifRules.length) get().setNotifRules(rules);
    }
  },

  // 1.48 — Bandeaux sur 1 ou 2 colonnes
  bannerColumns: 1,
  setBannerColumns: (n) => { const v = n === 2 ? 2 : 1; set({ bannerColumns: v }); setJSON(BANNER_COLUMNS_KEY, v); },

  // 1.40 — Compteurs ajoutés sous « Sobre depuis » : { [substanceId | '__global']: ['prev', 'record'] }
  extraCounters: {},
  toggleExtraCounter: (scope, id) => {
    const cur = get().extraCounters[scope] || [];
    const list = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]; // 1.41 : ajouté en dernier
    const next = { ...get().extraCounters, [scope]: list };
    set({ extraCounters: next });
    setJSON(EXTRA_COUNTERS_KEY, next);
  },
  // 1.42 : compteurs en réorganisation → la page des stats ne défile plus pendant le glissement
  countersEditing: false,
  setCountersEditing: (v) => set({ countersEditing: v || false }), // 1.44 : false ou la portée en cours ('__global' / id)
  // 1.43 : demande de sortie (bouton « Terminé » de la barre, changement d'onglet ou de page)
  countersExitTick: 0,
  requestCountersExit: () => set((s) => ({ countersExitTick: s.countersExitTick + 1 })),
  setExtraCountersOrder: (scope, list) => {
    const next = { ...get().extraCounters, [scope]: list };
    set({ extraCounters: next });
    setJSON(EXTRA_COUNTERS_KEY, next);
  },

  // Tap sur une notification « Toutes » / catégorie → liste des substances + flash du bandeau
  notifFocus: null, // { kind: 'all' | 'color', color, tick }
  lastNotifTap: null, // debug : { target, key, at, via }
  setLastNotifTap: (v) => set({ lastNotifTap: v }),
  lastBannerFlash: null, // debug : { id, at }
  setLastBannerFlash: (v) => set({ lastBannerFlash: v }),
  // kind : 'all' | 'color' | 'custom' | 'record' ; color = clé (couleur ou id du bandeau personnalisé)
  requestNotifFocus: (kind, color = null) => set((s) => ({
    notifFocus: { kind, color, tick: (s.notifFocus?.tick || 0) + 1 },
  })),

  // Verrouillage de l'app (1.25) : désactivé par défaut
  appLockEnabled: false,
  setAppLockEnabled: (on) => { set({ appLockEnabled: !!on }); setJSON(APP_LOCK_KEY, !!on); },

  // Catégorie = couleur avec au moins 2 substances. Si une couleur passe sous 2 (suppression,
  // changement de couleur, remise à zéro…), son bandeau et ses notifications sont SUPPRIMÉS.
  // Les notifications de substances qui n'existent plus sont supprimées aussi.
  pruneOrphans: () => {
    get().syncSobre();
    const { substances, colorBanners, notifRules, sobreBanner, customBanners } = get();
    const count = {};
    for (const sub of substances) count[sub.color] = (count[sub.color] || 0) + 1;
    const ids = new Set(substances.map((x) => x.id));
    // 1.41 : bandeaux personnalisés réduits à leurs substances existantes ; moins de 2 → supprimés
    const customs = customBanners
      .map((b) => ({ ...b, subIds: b.subIds.filter((id) => ids.has(id)) }))
      .filter((b) => b.subIds.length >= 2);
    const customIds = new Set(customs.map((b) => b.id));
    const banners = colorBanners.filter((c) => (
      c.startsWith('#') ? (count[c] || 0) >= 2
        : c.startsWith('custom:') ? customIds.has(c.slice(7))
          : true // 'record', 'last24'
    ));
    // 1.40 : une notification « toutes » / de catégorie n'existe qu'avec son bandeau
    const rules = notifRules.filter((r) => (
      (r.target === 'all' && sobreBanner)
      || (r.target === 'color' && (count[r.key] || 0) >= 2 && banners.includes(r.key))
      || (r.target === 'custom' && banners.includes(`custom:${r.key}`))
      || (r.target === 'record' && banners.includes('record'))
      || (r.target === 'sub' && ids.has(r.key))
    ));
    if (JSON.stringify(customs) !== JSON.stringify(customBanners)) get().saveCustomBanners(customs);
    if (banners.length !== colorBanners.length) get().saveColorBanners(banners);
    if (rules.length !== notifRules.length) { set({ notifRules: rules }); setJSON(NOTIF_RULES_KEY, rules); }
  },

  // Bandeaux « Sobre depuis » par couleur (1.22) : liste ordonnée de couleurs.
  // 1.41 : + custom:<id>, 'record', 'last24' ; 1.48 : + '__sobre'.
  colorBanners: [],
  saveColorBanners: (next) => {
    const sobre = next.includes('__sobre');
    set({ colorBanners: next, sobreBanner: sobre });
    setJSON(COLOR_BANNERS_KEY, next);
    setJSON(SOBRE_BANNER_KEY, sobre);
  },
  addColorBanner: (color) => {
    const cur = get().colorBanners;
    if (cur.includes(color)) return;
    get().saveColorBanners([...cur, color]);
  },
  // Import / restauration : ajoute à la fin les bandeaux absents (l'ordre actuel est conservé)
  mergeColorBanners: (colors = []) => {
    const cur = get().colorBanners;
    const add = colors.filter((c, i) => c && !cur.includes(c) && colors.indexOf(c) === i);
    if (add.length === 0) return;
    get().saveColorBanners([...cur, ...add]);
  },
  removeColorBanner: (color) => {
    get().saveColorBanners(get().colorBanners.filter((c) => c !== color));
    // 1.40 : ses notifications partent avec lui (1.41 : aussi bandeaux personnalisés et record)
    const rules = get().notifRules.filter((r) => !(
      (r.target === 'all' && color === '__sobre')
      || (r.target === 'color' && r.key === color)
      || (r.target === 'custom' && `custom:${r.key}` === color)
      || (r.target === 'record' && color === 'record')
    ));
    if (rules.length !== get().notifRules.length) get().setNotifRules(rules);
  },
  // 1.48 — Import / restauration : bandeaux (dont personnalisés), leurs notifications et la disposition.
  // Un bandeau personnalisé identique (même nom, mêmes substances) est réutilisé, sinon il est créé ;
  // ses entrées et notifications suivent son nouvel id.
  mergeBannerSetup: ({ banners = [], customBanners = [], notifs = [], bannerColumns = null } = {}) => {
    const idOf = {};
    let list = [...get().customBanners];
    const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
    for (const d of customBanners || []) {
      if (!d || !d.id || !Array.isArray(d.subIds) || d.subIds.length < 2) continue;
      const found = list.find((b) => b.name === d.name && sameSet(b.subIds, d.subIds));
      if (found) { idOf[d.id] = found.id; continue; }
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      list = [...list, { id, name: d.name, subIds: d.subIds }];
      idOf[d.id] = id;
    }
    if (list.length !== get().customBanners.length) get().saveCustomBanners(list);
    const entries = (banners || [])
      .map((c) => (c.startsWith('custom:') ? (idOf[c.slice(7)] ? `custom:${idOf[c.slice(7)]}` : null) : c))
      .filter(Boolean);
    get().mergeColorBanners(entries);
    const rules = (notifs || [])
      .map((r) => (r.target === 'custom' ? (idOf[r.key] ? { ...r, key: idOf[r.key] } : null) : r))
      .filter(Boolean);
    get().mergeNotifRules(rules);
    if (bannerColumns === 1 || bannerColumns === 2) get().setBannerColumns(bannerColumns);
  },
  // newOrder : couleurs visibles dans le nouvel ordre ; les couleurs masquées (0 substance) gardent leur place en fin
  reorderColorBanners: (newOrder) => {
    const rest = get().colorBanners.filter((c) => !newOrder.includes(c));
    get().saveColorBanners([...newOrder, ...rest]);
  },
  ready: false,

  loadAll: async () => {
    // Lectures en parallèle (avant : l'une après l'autre)
    const [all, rawCons, snapshots, colorBannersRaw, notifRules, appLockEnabled, sobrePref, extraCounters, customBanners, bannerColumns, customKinetics, subKinetics, perfOverlay] = await Promise.all([
      dbGetSubstances({ includeArchived: true }),
      dbGetAllConsumptions(),
      dbGetAllSnapshots(),
      getJSON(COLOR_BANNERS_KEY, []),
      getJSON(NOTIF_RULES_KEY, []),
      getJSON(APP_LOCK_KEY, false),
      getJSON(SOBRE_BANNER_KEY, null),
      getJSON(EXTRA_COUNTERS_KEY, {}),
      getJSON(CUSTOM_BANNERS_KEY, []),
      getJSON(BANNER_COLUMNS_KEY, 1),
      getJSON(CUSTOM_KINETICS_KEY, []),
      getJSON(SUB_KINETICS_KEY, {}),
      getJSON(PERF_OVERLAY_KEY, false),
    ]);
    // 1.40 : jamais réglé → affiché si l'app contient déjà des données (il l'était avant), sinon
    // masqué (nouvelle installation : aucun bandeau au départ)
    let sobreBanner = sobrePref;
    if (sobreBanner == null) {
      sobreBanner = all.length > 0 || snapshots.length > 0;
      setJSON(SOBRE_BANNER_KEY, sobreBanner);
    }
    // 1.48 : « Sobre de tout » entre dans la liste des bandeaux (il était fixe en haut → en tête)
    let colorBanners = Array.isArray(colorBannersRaw) ? colorBannersRaw : [];
    if (sobreBanner && !colorBanners.includes('__sobre')) {
      colorBanners = ['__sobre', ...colorBanners];
      setJSON(COLOR_BANNERS_KEY, colorBanners);
    }
    if (!sobreBanner && colorBanners.includes('__sobre')) sobreBanner = true;
    const hasUnconsulted = snapshots.some((s) => !s.consulted);
    const allConsumptions = rawCons.map(withDayKey); // déjà triées du plus récent au plus ancien
    const { bySub, last: lastTimestamps } = indexConsumptions(allConsumptions);
    set({
      allConsumptions,
      consumptionsLoaded: true,
      colorBanners,
      bannerColumns: bannerColumns === 2 ? 2 : 1,
      customKinetics: Array.isArray(customKinetics) ? customKinetics : [],
      perfOverlay: !!perfOverlay,
      subKinetics: (subKinetics && typeof subKinetics === 'object') ? subKinetics : {},
      notifRules: normalizeRules(notifRules),
      appLockEnabled: !!appLockEnabled,
      sobreBanner: !!sobreBanner,
      extraCounters: extraCounters && typeof extraCounters === 'object' ? extraCounters : {},
      customBanners: Array.isArray(customBanners) ? customBanners : [],
      substances: all.filter((s) => !s.archived),
      archivedSubstances: all.filter((s) => s.archived),
      lastTimestamps,
      consumptionsBySubstance: bySub,
      snapshots,
      hasUnconsultedSnapshots: hasUnconsulted,
      ready: true,
    });
    get().ensureBannersForRules();
    get().pruneOrphans();
  },

  // 1.32 : la liste n'est remplacée que si elle a réellement changé (évite de redessiner
  // la page Paramètres pendant qu'on la fait défiler)
  loadSnapshots: async () => {
    const snapshots = await dbGetAllSnapshots();
    const hasUnconsulted = snapshots.some((s) => !s.consulted);
    if (sameSnapshotList(get().snapshots, snapshots) && get().hasUnconsultedSnapshots === hasUnconsulted) return;
    set({ snapshots, hasUnconsultedSnapshots: hasUnconsulted });
  },

  markSnapshotsConsulted: async () => {
    if (!get().snapshots.some((s) => !s.consulted) && !get().hasUnconsultedSnapshots) return;
    await dbMarkSnapshotsConsulted();
    const snapshots = await dbGetAllSnapshots();
    set({ snapshots, hasUnconsultedSnapshots: false });
  },

  deleteSnapshot: async (id) => {
    await dbDeleteSnapshot(id);
    const snapshots = await dbGetAllSnapshots();
    const hasUnconsulted = snapshots.some((s) => !s.consulted);
    set({ snapshots, hasUnconsultedSnapshots: hasUnconsulted });
  },

  createSnapshotFromLive: async (baseName, substanceIds = null) => {
    const state = get();
    // Toutes les prises : stock central (avant : une requête par substance)
    const dbAllCons = state.consumptionsLoaded ? state.allConsumptions : await dbGetAllConsumptions();
    const uniqueName = await makeUniqueSnapshotName(baseName);
    const snap = await createSnapshot(
      { substances: state.substances, archivedSubstances: state.archivedSubstances, consumptions: dbAllCons, banners: state.colorBanners, notifs: state.notifRules, customBanners: state.customBanners, bannerColumns: state.bannerColumns, customKinetics: state.customKinetics, subKinetics: state.subKinetics },
      uniqueName,
      substanceIds
    );
    // 1.31 : rétention — on garde les 10 dernières sauvegardes de SÉCURITÉ automatiques
    // (avant-import / avant-restauration / avant-fusion). Jamais touchées : sauvegardes manuelles,
    // « archivage-… » (substances supprimées) et « remise-a-zero-… ».
    let snapshots = await dbGetAllSnapshots();
    const safety = snapshots.filter((x) => SAFETY_PREFIXES.some((p) => (x.name || '').startsWith(p)));
    if (safety.length > SAFETY_KEEP) {
      for (const old of safety.slice(SAFETY_KEEP)) await dbDeleteSnapshot(old.id); // liste déjà du plus récent au plus ancien
      snapshots = await dbGetAllSnapshots();
    }
    set({ snapshots, hasUnconsultedSnapshots: true });
    return snap;
  },

  // Fusion d'un snapshot dans les données live.
  // Clé de matching : NOM (case-insensitive, trim) uniquement.
  // Si une substance du snapshot a le même nom qu'une substance active :
  //   → les consos manquantes sont ajoutées à la substance ACTIVE (son id est utilisé)
  //   → couleur/icône/dosage de l'actif sont CONSERVÉS
  // Si pas de match par nom → la substance du snapshot est créée (nouvelle entrée)
  // Dédup consos par timestamp exact (sur la substance de destination).
  fusionSnapshot: async (snapshotId, substanceIds = null) => {
    const state = get();
    const jsonStr = await dbGetSnapshotData(snapshotId);
    if (!jsonStr) return { added: 0 };
    const snap = parseSnapshot(jsonStr);

    // Auto-snapshot AVANT la fusion
    await get().createSnapshotFromLive(`avant-fusion-${fmtDateTiretHM()}`);

    const activeSubs = [...state.substances, ...state.archivedSubstances];
    // Map : nom normalisé → substance active
    const activeByName = new Map();
    for (const s of activeSubs) {
      activeByName.set(normalizeName(s.name), s);
    }

    // Pour chaque substance du snapshot : trouver son équivalent actif par nom, ou créer
    // Map : snapshot_substance_id → active_substance_id (pour rerouter les consos)
    const idMap = {};
    for (const s of snap.substances) {
      if (substanceIds && !substanceIds.includes(s.id)) continue;
      const key = normalizeName(s.name);
      const matched = activeByName.get(key);
      if (matched) {
        // Match par nom → on garde l'actif, on route les consos vers lui
        idMap[s.id] = matched.id;
      } else {
        // Pas de match → créer avec les propriétés du snapshot
        await dbInsertSubstanceRaw({
          id: s.id, name: s.name, color: s.color, icon: s.icon,
          createdAt: s.createdAt, archived: !!s.archived, position: s.position ?? 0,
        });
        idMap[s.id] = s.id;
      }
    }

    // 1.64 : cinétiques perso avant les prises, pour que kineticMap soit prêt
    const kineticMap = get().mergeKinetics(snap.customKinetics, snap.subKinetics, idMap);

    // Consos : ajouter celles qui n'existent pas déjà (dedup par timestamp exact sur dest)
    let added = 0;
    for (const c of snap.consumptions) {
      if (substanceIds && !substanceIds.includes(c.substanceId)) continue;
      const destSubId = idMap[c.substanceId];
      if (!destSubId) continue; // substance ignorée (non cochée)
      const existingList = await dbGetConsumptionsBySubstance(destSubId);
      const dup = existingList.some((ec) => ec.timestamp === c.timestamp);
      if (dup) continue;
      await dbInsertConsumptionRaw({
        id: c.id, substanceId: destSubId, timestamp: c.timestamp,
        dosage: c.dosage, notes: c.notes, createdAt: c.createdAt,
        kineticId: kineticMap[c.kineticId] ?? c.kineticId ?? null,
      });
      added++;
    }

    // Reload tout
    await get().loadAll();
    return { added };
  },

  refreshLastTimestamps: async () => {
    const lastTimestamps = await dbGetLastTimestampBySubstance();
    set({ lastTimestamps });
  },

  // Conservé pour compatibilité : les prises sont déjà toutes en mémoire (stock central)
  loadConsumptionsForSubstance: async () => {},

  findByName: async (name) => {
    return await dbFindSubstanceByName(name);
  },

  // Crée une substance, avec vérification de doublons case-insensitive
  createSubstance: async ({ name, color, icon }) => {
    const trimmed = name.trim();
    // Vérifie si une substance (active ou archivée) existe avec ce nom (case-insensitive)
    const existing = [...get().substances, ...get().archivedSubstances].find(
      (s) => s.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      throw new Error(`Une substance nommée "${existing.name}" existe déjà`);
    }
    const created = await dbCreateSubstance({ name: trimmed, color, icon });
    // En FIN de liste, comme en base (avant : en tête en mémoire, puis en bas au redémarrage)
    set((state) => ({ substances: [...state.substances, created] }));
    get().syncSobre(); // 1.51 : 2e substance → « Sobre de tout » apparaît
    return created;
  },

  updateSubstance: async (id, fields) => {
    // Si on renomme, vérifier pas de doublon
    if (fields.name) {
      const trimmed = fields.name.trim();
      const existing = [...get().substances, ...get().archivedSubstances].find(
        (s) => s.id !== id && s.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        throw new Error(`Une substance nommée "${existing.name}" existe déjà`);
      }
      fields.name = trimmed;
    }
    await dbUpdateSubstance(id, fields);
    const updateInArray = (arr) =>
      arr.map((s) => (s.id === id ? { ...s, ...fields } : s));
    set((state) => ({
      substances: updateInArray(state.substances),
      archivedSubstances: updateInArray(state.archivedSubstances),
    }));
    if (fields.color) get().pruneOrphans(); // une couleur peut passer sous 2 substances
  },

  // Suppression d'une substance = archivage via snapshot + wipe de la DB
  // Snapshot nommé "archivage-<nom>-DD-MM-YYYY" contenant uniquement cette substance et ses consos
  deleteSubstance: async (id) => {
    const sub = [...get().substances, ...get().archivedSubstances].find((s) => s.id === id);
    if (sub) {
      // Nom du snapshot : slug depuis le nom de la substance
      const slug = sub.name.trim().replace(/\s+/g, '-').toLowerCase();
      await get().createSnapshotFromLive(`archivage-${slug}-${fmtDateTiretHM()}`, [id]);
    }
    await dbDeleteSubstance(id);
    const newCons = { ...get().consumptionsBySubstance };
    delete newCons[id];
    const newLast = { ...get().lastTimestamps };
    delete newLast[id];
    set((state) => ({
      substances: state.substances.filter((s) => s.id !== id),
      archivedSubstances: state.archivedSubstances.filter((s) => s.id !== id),
      consumptionsBySubstance: newCons,
      lastTimestamps: newLast,
      allConsumptions: state.allConsumptions.filter((c) => c.substanceId !== id),
    }));
    get().pruneOrphans(); // notifs de la substance + catégorie éventuellement dissoute
  },

  archiveSubstance: async (id) => {
    await dbArchiveSubstance(id);
    const sub = get().substances.find((s) => s.id === id);
    if (sub) {
      set((state) => ({
        substances: state.substances.filter((s) => s.id !== id),
        archivedSubstances: [{ ...sub, archived: true }, ...state.archivedSubstances],
      }));
    }
    get().syncSobre();
  },

  restoreSubstance: async (id) => {
    await dbRestoreSubstance(id);
    const sub = get().archivedSubstances.find((s) => s.id === id);
    if (sub) {
      set((state) => ({
        archivedSubstances: state.archivedSubstances.filter((s) => s.id !== id),
        substances: [{ ...sub, archived: false }, ...state.substances],
      }));
    }
    get().syncSobre();
  },

  // ---- Consumptions ----

  // Ajout / modification / suppression : la base, puis le stock central en mémoire (1.31).
  // Chaque substance a TOUJOURS sa liste complète (plus de liste partielle ni de compteur à « — »).
  createConsumption: async ({ substanceId, timestamp, dosage, notes, kineticId }) => {
    marquer(`prise enregistrée (substance ${substanceId})`);
    const created = withDayKey(await chronoAsync('base : création', () => dbCreateConsumption({ substanceId, timestamp, dosage, notes, kineticId })));
    set((state) => applyConsumptionChange(state, substanceId, (list) => [...list, created], (all) => [...all, created]));
    mesurerRendu('écriture → écran (création)');
    return created;
  },

  updateConsumption: async (id, substanceId, { timestamp, dosage, notes, kineticId }) => {
    marquer(`prise modifiée (${id})`);
    await chronoAsync('base : modification', () => dbUpdateConsumption(id, { timestamp, dosage, notes, kineticId }));
    const patch = (c) => (c.id === id ? withDayKey({ ...c, timestamp, dosage, notes, kineticId: kineticId ?? null }) : c);
    set((state) => applyConsumptionChange(state, substanceId, (list) => list.map(patch), (all) => all.map(patch)));
    mesurerRendu('écriture → écran (modification)');
  },

  reorderSubstances: async (orderedIds) => {
    await dbReorderSubstances(orderedIds);
    // Réordonne le state immédiatement
    const current = get().substances;
    const byId = Object.fromEntries(current.map((s) => [s.id, s]));
    const reordered = orderedIds.map((id, i) => byId[id] && { ...byId[id], position: i }).filter(Boolean);
    // Ajoute à la fin celles qui n'auraient pas été dans orderedIds (sécurité)
    const seen = new Set(orderedIds);
    const rest = current.filter((s) => !seen.has(s.id));
    set({ substances: [...reordered, ...rest] });
  },

  // ---- Wipe ----

  wipeAll: async () => {
    // Auto-snapshot AVANT wipe
    await get().createSnapshotFromLive(`remise-a-zero-${fmtDateTiretHM()}`);
    await dbWipeAll();
    set({
      substances: [],
      archivedSubstances: [],
      lastTimestamps: {},
      consumptionsBySubstance: {},
      allConsumptions: [],
    });
    get().pruneOrphans();
  },

  deleteConsumption: async (id, substanceId) => {
    marquer(`prise supprimée (${id})`);
    await chronoAsync('base : suppression', () => dbDeleteConsumption(id));
    set((state) => applyConsumptionChange(
      state, substanceId,
      (list) => list.filter((c) => c.id !== id),
      (all) => all.filter((c) => c.id !== id),
    ));
    mesurerRendu('écriture → écran (suppression)');
  },
}));
