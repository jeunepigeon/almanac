import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Pressable, Modal,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../theme';
import {
  WINDOWS,
  computeStats,
  computeGlobalStats,
  formatInterval,
  formatDaysLong,
  windowRange,
} from '../utils/stats';
import { BarChart, PieChart, ChartCard, MultiLineChart } from './Charts';
import { useStore } from '../store';
import ExtraCounters from './ExtraCounters';

const WEEKDAY_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const HOUR_LABELS_24 = ['0','','','','','','6','','','','','','12','','','','','','18','','','','',''];

const ALL_WINDOWS = [...WINDOWS, { id: 'custom', label: 'Perso' }];

function fmt(ts) {
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(2);
  return `${dd}/${mm}/${yy}`;
}

export default function StatsView({
  mode = 'substance',
  consumptions,
  consumptionsBySubstance,
  substancesById,
  color = theme.colors.text,
  navigation,
  substanceId,
}) {
  const [windowId, setWindowId] = useState('30d');
  const [pieSelection, setPieSelection] = useState(null);
  const [infoVisible, setInfoVisible] = useState(false);
  const [useDosesRaw, setUseDoses] = useState(false); // false = réinitialisations, true = doses
  // 1.63 : camembert par substance ou par catégorie de couleur (≥ 2 substances) ; toujours ouvert sur
  // Substances. En catégories : une courbe par catégorie (somme des prises) et plus de pilule Dosage.
  const [pieMode, setPieMode] = useState('subs');
  const catMode = mode === 'global' && pieMode === 'cats';
  const useDoses = catMode ? false : useDosesRaw;
  const [customStart, setCustomStart] = useState(() => Date.now() - 30 * 86400000);
  const [customEnd, setCustomEnd] = useState(() => Date.now());
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerTarget, setPickerTarget] = useState('start');

  const now = Date.now();

  const effectiveRange = useMemo(() => {
    if (windowId === 'custom') return [customStart, customEnd];
    return windowRange(windowId, now);
  }, [windowId, customStart, customEnd]);

  const subStats = useMemo(() => {
    if (mode !== 'substance') return null;
    const range = windowId === 'custom' ? effectiveRange : null;
    return computeStats(consumptions || [], windowId, { customRange: range, useDoses: useDoses });
  }, [mode, consumptions, windowId, effectiveRange, useDoses]);

  const globalStats = useMemo(() => {
    if (mode !== 'global') return null;
    const range = windowId === 'custom' ? effectiveRange : null;
    return computeGlobalStats(
      consumptionsBySubstance || {},
      substancesById || {},
      windowId,
      now,
      { activeOnly: true, customRange: range }
    );
  }, [mode, consumptionsBySubstance, substancesById, windowId, effectiveRange]);

  const aggregateStats = useMemo(() => {
    if (mode !== 'global') return null;
    const allConsos = [];
    for (const subId of Object.keys(consumptionsBySubstance || {})) {
      const sub = substancesById?.[subId];
      if (!sub || sub.archived) continue;
      if (pieSelection && pieSelection[subId] === false) continue;
      allConsos.push(...(consumptionsBySubstance[subId] || []));
    }
    const range = windowId === 'custom' ? effectiveRange : null;
    return computeStats(allConsos, windowId, { customRange: range, useDoses: useDoses });
  }, [mode, consumptionsBySubstance, substancesById, windowId, effectiveRange, pieSelection, useDoses]);

  const stats = subStats || aggregateStats;

  // Stats complètes non filtrées pour pause/série
  const fullSubStats = useMemo(() => {
    if (mode !== 'substance') return null;
    return computeStats(consumptions || [], 'all');
  }, [mode, consumptions]);

  const distinctActiveSubsCount = useMemo(() => {
    if (mode !== 'global' || !globalStats) return 0;
    return globalStats.breakdown.length;
  }, [mode, globalStats]);

  useEffect(() => {
    if (mode !== 'global' || !substancesById) return;
    setPieSelection((prev) => {
      const next = { sobres: prev?.sobres ?? true };
      // Mémorisation persistante : on garde l'état de TOUTES les substances actives
      // (même celles absentes de la fenêtre courante), pour que décocher cannabis en 30j
      // reste décoché quand cannabis réapparaît dans une autre fenêtre.
      for (const subId of Object.keys(substancesById)) {
        const sub = substancesById[subId];
        if (!sub || sub.archived) continue;
        next[subId] = prev?.[subId] ?? true;
      }
      return next;
    });
  }, [mode, substancesById]);

  const pieData = useMemo(() => {
    if (!globalStats || !pieSelection) return [];
    const data = [];
    if (pieSelection.sobres && globalStats.jourssobresEntry) {
      data.push({ id: 'sobres', label: 'Jours sobres', value: globalStats.jourssobresEntry.count, color: theme.colors.textFaint });
    }
    for (const b of globalStats.breakdown) {
      if (pieSelection[b.substance.id]) {
        data.push({ id: b.substance.id, label: b.substance.name, value: b.count, color: b.substance.color });
      }
    }
    return data;
  }, [globalStats, pieSelection]);

  const togglePieItem = useCallback((id) => {
    setPieSelection((prev) => prev ? { ...prev, [id]: !prev[id] } : prev);
  }, []);

  // 1.63 — Catégories : couleurs portées par au moins 2 substances actives (comme les bandeaux).
  // Une couleur à 1 seule substance reste affichée comme la substance.
  const catOf = useMemo(() => {
    if (mode !== 'global' || !substancesById) return {};
    const byColor = {};
    for (const sub of Object.values(substancesById)) {
      if (!sub || sub.archived) continue;
      (byColor[sub.color] = byColor[sub.color] || []).push(sub);
    }
    const out = {}; // subId → { id, color, names, subIds } (seulement les vraies catégories)
    for (const [c, subs] of Object.entries(byColor)) {
      if (subs.length < 2) continue;
      const cat = { id: `cat:${c}`, color: c, names: subs.map((x) => x.name), subIds: subs.map((x) => x.id) };
      for (const x of subs) out[x.id] = cat;
    }
    return out;
  }, [mode, substancesById]);

  // Lignes du camembert en mode catégories : jours cumulés des substances de la catégorie
  const catItems = useMemo(() => {
    if (!catMode || !globalStats) return [];
    const items = []; const byCat = {};
    for (const b of globalStats.breakdown) {
      const cat = catOf[b.substance.id];
      if (!cat) { items.push({ kind: 'sub', id: b.substance.id, color: b.substance.color, label: b.substance.name, count: b.count, subIds: [b.substance.id] }); continue; }
      let it = byCat[cat.id];
      if (!it) { it = byCat[cat.id] = { kind: 'cat', id: cat.id, color: cat.color, names: cat.names, count: 0, subIds: cat.subIds, counts: {} }; items.push(it); }
      it.count += b.count; it.counts[b.substance.id] = b.count;
    }
    // 1.65 : catégories en premier, puis les substances de couleur unique
    return items.sort((a, b) => (
      a.kind === b.kind ? a.color.localeCompare(b.color) : (a.kind === 'cat' ? -1 : 1)
    ));
  }, [catMode, globalStats, catOf]);

  const catChecked = (it) => !!pieSelection && it.subIds.some((id) => pieSelection[id] !== false);
  // Décocher une catégorie = décocher toutes ses substances (sélection partagée avec le mode Substances)
  const toggleCat = useCallback((it) => {
    setPieSelection((prev) => {
      if (!prev) return prev;
      const on = it.subIds.some((id) => prev[id] !== false);
      const next = { ...prev };
      for (const id of it.subIds) next[id] = !on;
      return next;
    });
  }, []);

  const pieDataShown = useMemo(() => {
    if (!catMode) return pieData;
    const data = [];
    if (pieSelection?.sobres && globalStats?.jourssobresEntry) {
      data.push({ id: 'sobres', label: 'Jours sobres', value: globalStats.jourssobresEntry.count, color: theme.colors.textFaint });
    }
    for (const it of catItems) {
      const v = it.kind === 'cat'
        ? it.subIds.reduce((a, id) => a + (pieSelection?.[id] !== false ? (it.counts[id] || 0) : 0), 0)
        : (pieSelection?.[it.id] !== false ? it.count : 0);
      if (v > 0) data.push({ id: it.id, label: it.label || it.names.join(' • '), value: v, color: it.color });
    }
    return data;
  }, [catMode, pieData, catItems, pieSelection, globalStats]);

  // Breakdown trié par couleur (pour regrouper couleurs identiques)
  const sortedBreakdown = useMemo(() => {
    if (!globalStats?.breakdown) return [];
    return [...globalStats.breakdown].sort((a, b) =>
      a.substance.color.localeCompare(b.substance.color)
    );
  }, [globalStats]);

  const dominantColor = useMemo(() => {
    if (mode !== 'global' || !globalStats?.breakdown?.length) return color;
    const top = globalStats.breakdown.find((b) => !pieSelection || pieSelection[b.substance.id] !== false);
    return top ? top.substance.color : color;
  }, [mode, globalStats, pieSelection, color]);

  // (1.31) supprimé : couleur dominante par jour + couleurs de segments — vestiges de l'ancienne
  // courbe arc-en-ciel, recalculés sur toutes les prises sans être affichés.

  // Multi-courbes au global : une courbe par substance cochée
  const multiCurves = useMemo(() => {
    if (mode !== 'global' || !stats?.timeline || !consumptionsBySubstance) return null;
    const timeline = stats.timeline;
    if (timeline.length === 0) return null;

    const dayKey = (ts) => {
      const d = new Date(ts);
      const p = (n) => (n < 10 ? `0${n}` : `${n}`);
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    };

    const curves = [];
    for (const subId of Object.keys(consumptionsBySubstance)) {
      const sub = substancesById?.[subId];
      if (!sub || sub.archived) continue;

      const subConsos = consumptionsBySubstance[subId] || [];

      // Détecte si AU MOINS UNE conso de cette substance a un dosage utilisable
      const hasAnyDosage = subConsos.some((c) => {
        const v = parseFloat(c.dosage);
        return !isNaN(v) && v > 0;
      });

      // Agrège par jour
      const dayMap = {};
      const daysWithConso = new Set();
      for (const c of subConsos) {
        const k = c.dayKey || dayKey(c.timestamp);
        daysWithConso.add(k);
        if (useDoses && hasAnyDosage) {
          // Mode doses ET la substance a des dosages : somme des dosages
          const v = parseFloat(c.dosage);
          dayMap[k] = (dayMap[k] || 0) + (isNaN(v) ? 0 : v);
        } else {
          // Mode réinitialisations OU pas de dosage : compte les prises
          dayMap[k] = (dayMap[k] || 0) + 1;
        }
      }

      // Mode doses sans dosage → on force hauteur plate à 0.5 pour les jours consommés
      const usePlateauMode = useDoses && !hasAnyDosage;

      const points = timeline.map((p) => {
        const k = dayKey(p.ts);
        if (usePlateauMode) {
          return { ts: p.ts, count: daysWithConso.has(k) ? 0.5 : 0 };
        }
        return { ts: p.ts, count: dayMap[k] || 0 };
      });

      if (points.some((p) => p.count > 0)) {
        const visible = !pieSelection || pieSelection[subId] !== false;
        const cat = catMode ? catOf[subId] : null;
        if (cat) {
          // 1.63 : une courbe par catégorie = somme des prises de ses substances cochées
          let cc = curves.find((x) => x.id === cat.id);
          if (!cc) {
            cc = { id: cat.id, name: cat.names.join(' • '), color: cat.color, points: timeline.map((p) => ({ ts: p.ts, count: 0 })), visible: false };
            curves.push(cc);
          }
          if (visible) {
            cc.visible = true;
            points.forEach((p, i) => { cc.points[i].count += p.count; });
          }
        } else {
          curves.push({
            id: sub.id,
            name: sub.name,
            color: sub.color,
            points,
            visible,
          });
        }
      }
    }
    return curves;
  }, [mode, stats, consumptionsBySubstance, substancesById, pieSelection, useDoses, catMode, catOf]);

  // Dernière conso toutes substances confondues (pour le hero global)
  const lastGlobalTimestamp = useMemo(() => {
    if (mode !== 'global' || !consumptionsBySubstance) return null;
    let max = 0;
    for (const list of Object.values(consumptionsBySubstance)) {
      for (const c of list) if (c.timestamp > max) max = c.timestamp;
    }
    return max || null;
  }, [mode, consumptionsBySubstance]);

  // 1.47 : seulement les compteurs ajoutés dans l'onglet Stats (le principal est sous les onglets)
  const heroScope = mode === 'global' ? '__global' : substanceId;
  const countersEditing = useStore((st) => !!heroScope && st.countersEditing === heroScope);
  const substanceTimestamps = useMemo(
    () => (mode === 'substance' ? (consumptions || []).map((c) => c.timestamp) : []),
    [mode, consumptions],
  );
  // 1.40 : toutes les prises (toutes substances) pour les compteurs ajoutés du global
  const globalTimestamps = useMemo(() => {
    if (mode !== 'global' || !consumptionsBySubstance) return [];
    const out = [];
    for (const list of Object.values(consumptionsBySubstance)) for (const c of list) out.push(c.timestamp);
    return out;
  }, [mode, consumptionsBySubstance]);

  const openPicker = (target) => {
    setPickerTarget(target);
    setPickerVisible(true);
  };

  const onPickerChange = (event, selectedDate) => {
    setPickerVisible(false);
    if (event.type === 'dismissed' || !selectedDate) return;
    if (pickerTarget === 'start') setCustomStart(selectedDate.getTime());
    else setCustomEnd(selectedDate.getTime());
  };

  const bandColor = mode === 'global' ? '#FFFFFF' : color;

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent} scrollEnabled={!countersEditing}>

      {/* 1.47 : le compteur principal est le petit compteur sous les onglets ; ici, seulement les
          compteurs ajoutés (précédente / plus longue) et la pilule « + », posée sur le séparateur
          qui sert de bordure au petit compteur. */}
      {mode === 'global' && (
        <View style={styles.extraOnly}>
          <ExtraCounters scope="__global" timestamps={globalTimestamps} color={theme.colors.text} flushTop />
        </View>
      )}
      {mode === 'substance' && !!substanceId && (
        <View style={styles.extraOnly}>
          <ExtraCounters scope={substanceId} timestamps={substanceTimestamps} color={color} flushTop />
        </View>
      )}

      {/* 1.43 : compteurs en réorganisation → tout le reste assombri et figé */}
      <View style={countersEditing && { opacity: theme.dim }} pointerEvents={countersEditing ? 'none' : 'auto'}>
      {/* Sélecteur fenêtre */}
      <View style={styles.windowSelector}>
        {ALL_WINDOWS.map((w) => (
          <TouchableOpacity
            key={w.id}
            onPress={() => setWindowId(w.id)}
            style={[styles.windowChip, windowId === w.id && { borderColor: color, backgroundColor: theme.colors.surfaceAlt }]}
          >
            <Text style={[styles.windowChipText, windowId === w.id && { color: theme.colors.text }]}>
              {w.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Bandeau période */}
      {windowId === 'custom' ? (
        <View style={styles.customRangeRow}>
          <TouchableOpacity onPress={() => openPicker('start')} style={styles.customDateBtn}>
            <Text style={[styles.customDateText, { color: bandColor }]}>{fmt(customStart)}</Text>
          </TouchableOpacity>
          <Text style={styles.customSep}>—</Text>
          <TouchableOpacity onPress={() => openPicker('end')} style={styles.customDateBtn}>
            <Text style={[styles.customDateText, { color: bandColor }]}>{fmt(customEnd)}</Text>
          </TouchableOpacity>
        </View>
      ) : effectiveRange[0] !== null ? (
        <Text style={[styles.periodBand, { color: bandColor }]}>
          {fmt(effectiveRange[0])} — {fmt(effectiveRange[1])}
        </Text>
      ) : null}

      {/* DatePicker Android */}
      {pickerVisible && (
        <DateTimePicker
          value={new Date(pickerTarget === 'start' ? customStart : customEnd)}
          mode="date"
          display="default"
          onChange={onPickerChange}
          maximumDate={pickerTarget === 'start' ? new Date(customEnd) : new Date()}
          minimumDate={pickerTarget === 'end' ? new Date(customStart) : undefined}
        />
      )}

      {stats && (
        <>
          <View style={styles.numbersRow}>
            <Metric value={stats.total} label="Total" />
            <Metric value={stats.daysWithConsumption} label="Jours avec" />
            <Metric value={stats.daysWithoutConsumption} label="Jours sans" />
          </View>

          <View style={styles.numbersRow}>
            <Metric value={stats.avgPerWeek.toFixed(1)} label="/ semaine" />
            <Metric value={formatInterval(stats.avgIntervalMs)} label="Intervalle moy." />
            <Metric
              value={(() => {
                const total = stats.daysWithConsumption + stats.daysWithoutConsumption;
                if (total === 0) return '—';
                const pct = (stats.daysWithConsumption / total) * 100;
                return `${pct.toFixed(0)}%`;
              })()}
              label="Jours consommés"
            />
          </View>

          {/* Pause/série sur historique COMPLET */}
          <View style={styles.numbersRow}>
            {mode === 'substance' && fullSubStats ? (
              <>
                <Metric value={formatDaysLong(fullSubStats.longestSoberStreak)} label="+ longue pause" />
                <Metric value={formatDaysLong(fullSubStats.longestActiveStreak)} label="+ longue série" />
                <Metric value={formatDaysLong(fullSubStats.currentSoberStreak)} label="Pause en cours" />
              </>
            ) : (
              <>
                <Metric value={stats.longestSoberStreak ? formatDaysLong(stats.longestSoberStreak) : '—'} label="+ longue pause" />
                <Metric value={stats.longestActiveStreak ? formatDaysLong(stats.longestActiveStreak) : '—'} label="+ longue série" />
                <Metric value={stats.currentSoberStreak ? formatDaysLong(stats.currentSoberStreak) : '—'} label="Pause en cours" />
              </>
            )}
          </View>

          {stats.hasDosageData && (
            <ChartCard title={`Dosage (${stats.dosageCount} valeur${stats.dosageCount > 1 ? 's' : ''})`}>
              <View style={styles.dosageRow}>
                <View style={styles.dosageCell}>
                  <Text style={styles.dosageValue}>{stats.dosageTotal.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}</Text>
                  <Text style={styles.dosageLabel}>Total cumulé</Text>
                </View>
                <View style={styles.dosageCell}>
                  <Text style={styles.dosageValue}>{stats.dosageAvg != null ? stats.dosageAvg.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) : '—'}</Text>
                  <Text style={styles.dosageLabel}>Moyenne par prise</Text>
                </View>
              </View>
            </ChartCard>
          )}

          {mode === 'global' && globalStats && distinctActiveSubsCount > 0 && pieSelection && (
            <ChartCard title={
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitleText}>Répartition des jours</Text>
                <TouchableOpacity onPress={() => setInfoVisible(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="information-circle-outline" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
                {/* 1.63 : Substances | Catégories (même style que Prises | Dosage) */}
                <TouchableOpacity
                  style={[styles.capsule, styles.capsuleWide]}
                  activeOpacity={0.7}
                  onPress={() => setPieMode((m) => (m === 'subs' ? 'cats' : 'subs'))}
                >
                  <View style={[styles.capsuleIndicator, styles.capsuleIndicatorWide, catMode && styles.capsuleIndicatorWideRight]} />
                  <View style={styles.capsuleLabel}>
                    <Text style={[styles.capsuleText, !catMode && styles.capsuleTextActive]}>Substances</Text>
                  </View>
                  <View style={styles.capsuleLabel}>
                    <Text style={[styles.capsuleText, catMode && styles.capsuleTextActive]}>Catégories</Text>
                  </View>
                </TouchableOpacity>
              </View>
            }>
              <View style={styles.pieRow}>
                <PieChart size={130} data={pieDataShown} />
                <View style={[styles.pieCheckboxList, { flex: 1 }]}>
                  {globalStats.jourssobresEntry && (
                    <PieCheckbox id="sobres" label="Jours sobres" value={globalStats.jourssobresEntry.count} color={theme.colors.textFaint} checked={!!pieSelection.sobres} onToggle={() => togglePieItem('sobres')} />
                  )}
                  {catMode
                    ? catItems.map((it, i) => (
                      <View key={it.id}>
                        {/* filet entre le bloc des catégories et les substances de couleur unique */}
                        {it.kind === 'sub' && i > 0 && catItems[i - 1].kind === 'cat' && (
                          <View style={styles.pieSep} />
                        )}
                        <PieCheckbox
                          id={it.id}
                          label={it.kind === 'cat'
                            ? <CatLabel names={it.names} color={it.color} on={catChecked(it)} />
                            : it.label}
                          value={it.count}
                          color={it.color}
                          teinte={it.color}
                          checked={catChecked(it)}
                          onToggle={() => toggleCat(it)}
                        />
                      </View>
                    ))
                    : sortedBreakdown.map((b) => (
                      <PieCheckbox key={b.substance.id} id={b.substance.id} label={b.substance.name} value={b.count} color={b.substance.color} teinte={b.substance.color} checked={!!pieSelection[b.substance.id]} onToggle={() => togglePieItem(b.substance.id)} />
                    ))}
                </View>
              </View>
              <Text style={styles.pieNote}>En jours · {globalStats.totalDaysInWindow}j au total</Text>
            </ChartCard>
          )}

          <Modal visible={infoVisible} transparent animationType="fade" onRequestClose={() => setInfoVisible(false)}>
            <Pressable style={styles.infoOverlay} onPress={() => setInfoVisible(false)}>
              <View style={styles.infoCard}>
                <Text style={styles.infoTitle}>Comment lire ce camembert</Text>
                <Text style={styles.infoText}>
                  Chaque tranche représente un nombre de <Text style={styles.infoEmphasis}>jours</Text> sur la période.{'\n\n'}
                  Décocher une substance l'exclut aussi du timeline et des autres graphiques.{'\n\n'}
                  <Text style={styles.infoEmphasis}>Catégories</Text> = substances de même couleur regroupées (à partir de 2), jours cumulés. Une couleur portée par une seule substance reste listée à part, sous le filet.{'\n\n'}
                  <Text style={styles.infoEmphasis}>Jours sobres</Text> = jours sans aucune consommation.
                </Text>
                <TouchableOpacity onPress={() => setInfoVisible(false)} style={styles.infoClose}>
                  <Text style={styles.infoCloseText}>Fermer</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Modal>

          <ChartCard title={
            <View style={styles.cardTitleRow}>
              <Text style={styles.cardTitleText}>Activité dans le temps</Text>
              {!catMode && <TouchableOpacity
                style={styles.capsule}
                activeOpacity={0.7}
                onPress={() => setUseDoses((v) => !v)}
              >
                <View style={[styles.capsuleIndicator, useDoses && styles.capsuleIndicatorRight]} />
                <View style={styles.capsuleLabel}>
                  <Text style={[styles.capsuleText, !useDoses && styles.capsuleTextActive]}>Prises</Text>
                </View>
                <View style={styles.capsuleLabel}>
                  <Text style={[styles.capsuleText, useDoses && styles.capsuleTextActive]}>Dosage</Text>
                </View>
              </TouchableOpacity>}
            </View>
          }>
            {mode === 'global' && multiCurves && multiCurves.length > 0 ? (
              <MultiLineChart curves={multiCurves} height={140} forcePoints={windowId === '30d' || windowId === '90d'} timeline={stats.timeline} clusterGap={Math.max(1, Math.floor((stats.timeline?.length || 0) * 0.15))} />
            ) : stats.timeline && stats.timeline.length > 0 && stats.total > 0 ? (
              <MultiLineChart
                curves={[{
                  id: 'substance',
                  name: 'substance',
                  color: dominantColor,
                  points: stats.timeline,
                  visible: true,
                }]}
                height={140}
                forcePoints={windowId === '30d' || windowId === '90d'}
                timeline={stats.timeline}
                clusterGap={Math.max(1, Math.floor(stats.timeline.length * 0.15))}
              />
            ) : (
              <View style={styles.emptyChart}><Text style={styles.emptyChartText}>Pas de consommation sur la période</Text></View>
            )}
          </ChartCard>

          <ChartCard title="Heure de la journée">
            {stats.total > 0 ? (
              <BarChart data={stats.hourDistribution} labels={HOUR_LABELS_24} color={dominantColor} height={100} />
            ) : (
              <View style={styles.emptyChart}><Text style={styles.emptyChartText}>Pas de consommation sur la période</Text></View>
            )}
          </ChartCard>

          <ChartCard title="Jour de la semaine">
            {stats.total > 0 ? (
              <BarChart data={stats.weekdayDistribution} labels={WEEKDAY_LABELS} color={dominantColor} height={100} />
            ) : (
              <View style={styles.emptyChart}><Text style={styles.emptyChartText}>Pas de consommation sur la période</Text></View>
            )}
          </ChartCard>
        </>
      )}
      <View style={{ height: 60 }} />
      </View>
    </ScrollView>
  );
}

function Metric({ value, label }) {
  return (
    <View style={styles.metricCell}>
      <Text style={styles.metricValue} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

// 1.63 : nom d'une catégorie = ses substances séparées par « • », à sa couleur (comme le + des bandeaux)
// 1.67 : une catégorie n'a pas de nom. Une languette à sa couleur, de largeur fixe, avec autant
// de points évidés que de substances dans le groupe.
function CatLabel({ names, color, on }) {
  return (
    <View style={[styles.pieCatDots, { backgroundColor: on ? color : theme.colors.surfaceAlt }]}>
      {names.map((n, i) => (
        <View
          key={`${n}-${i}`}
          style={[styles.pieCatDot, { backgroundColor: on ? theme.colors.background : theme.colors.textFaint }]}
        />
      ))}
    </View>
  );
}

// 1.65 : plus de petite pastille devant un nom de substance — la couleur est portée par la case
// et par le texte. Une catégorie, elle, n'affiche que ses points (voir CatLabel).
function PieCheckbox({ label, value, color, checked, onToggle, teinte = null }) {
  return (
    <Pressable onPress={onToggle} style={styles.pieCheckboxRow}>
      <View style={[styles.pieCheckboxBox, checked && { backgroundColor: color, borderColor: color }]}>
        {checked && <Ionicons name="checkmark" size={10} color="#fff" />}
      </View>
      {typeof label === 'string'
        ? (
          <Text
            style={[
              styles.pieCheckboxLabel,
              checked && teinte ? { color: teinte } : null,
              !checked && styles.pieCheckboxLabelOff,
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
        )
        : <View style={{ flex: 1 }}>{label}</View>}
      <Text style={[styles.pieCheckboxValue, !checked && { color: theme.colors.textFaint }]}>{value}j</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingTop: theme.spacing.sm, paddingBottom: 20 },
  // collé sous le petit compteur (annule le paddingTop du ScrollView) : son 1er séparateur = la bordure
  extraOnly: { alignItems: 'center', marginTop: -theme.spacing.sm, marginBottom: theme.spacing.md },
  windowSelector: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs, paddingHorizontal: theme.spacing.md, marginBottom: theme.spacing.xs, justifyContent: 'center' },
  windowChip: { paddingHorizontal: theme.spacing.sm, paddingVertical: theme.spacing.xs, borderRadius: 4, borderWidth: 1, borderColor: theme.colors.border },
  windowChipText: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', letterSpacing: 0.5 },
  customRangeRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: theme.spacing.md, marginHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md, marginTop: theme.spacing.xs,
  },
  customDateBtn: {
    paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm,
    borderRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border,
    minWidth: 90, alignItems: 'center',
  },
  customDateText: { fontSize: theme.font.sizes.sm, fontWeight: '300', letterSpacing: 1 },
  customSep: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '200' },
  periodBand: {
    fontSize: theme.font.sizes.xs, fontWeight: '300', letterSpacing: 1,
    textAlign: 'center', opacity: 0.6,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  numbersRow: { flexDirection: 'row', paddingHorizontal: theme.spacing.md, marginBottom: theme.spacing.md, gap: theme.spacing.sm },
  metricCell: { flex: 1, backgroundColor: theme.colors.surface, paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.sm, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border, alignItems: 'center', height: 96, justifyContent: 'center' },
  metricValueAlign: { textAlign: 'center' },
  metricValue: { color: theme.colors.text, fontSize: theme.font.sizes.lg, fontWeight: '300', fontVariant: ['tabular-nums'], letterSpacing: 0.5, textAlign: 'center' },
  metricLabel: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', letterSpacing: 0.5, textTransform: 'lowercase', marginTop: 4, textAlign: 'center' },
  pieRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  pieNote: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', letterSpacing: 0.5, textAlign: 'center', marginTop: theme.spacing.sm },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, minHeight: 26 },
  cardTitleText: { color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '400', letterSpacing: 1.5, textTransform: 'uppercase', flex: 1 },
  pieCheckboxList: { paddingLeft: theme.spacing.sm, gap: 4 },
  pieCheckboxRow: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 3 },
  pieCheckboxBox: { width: 14, height: 14, borderRadius: 3, borderWidth: 1, borderColor: theme.colors.textMuted, justifyContent: 'center', alignItems: 'center' },
  // Languette de largeur fixe : toutes les catégories se ressemblent, seuls les points changent
  pieCatDots: {
    width: 72, height: 11, borderRadius: 999, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  pieCatDot: { width: 5, height: 5, borderRadius: 2.5 },
  pieSep: { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border, marginVertical: 5 },
  pieCheckboxLabel: { flex: 1, color: theme.colors.text, fontSize: 11, fontWeight: '300' },
  pieCheckboxLabelOff: { color: theme.colors.textFaint },
  pieCheckboxValue: { color: theme.colors.textMuted, fontSize: 11, fontWeight: '300', fontVariant: ['tabular-nums'] },
  chartExpandWrap: { position: 'relative' },
  expandIcon: {
    position: 'absolute', top: 0, right: 4,
    padding: 4, opacity: 0.6,
  },
  exploreHint: {
    color: theme.colors.textFaint, fontSize: 10, fontWeight: '300',
    textAlign: 'center', marginTop: theme.spacing.xs,
    letterSpacing: 0.5, fontStyle: 'italic',
  },
  modeSwitch: { flexDirection: 'row', gap: 0 },
  capsule: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    padding: 2,
    position: 'relative',
    width: 130,
    height: 26,
  },
  capsuleIndicator: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 63,
    height: 22,
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.text,
  },
  capsuleWide: { width: 140 },
  capsuleIndicatorWide: { width: 68 },
  capsuleIndicatorWideRight: { left: 70 },
  catSep: { opacity: 0.45 },
  capsuleIndicatorRight: {
    left: 65,
  },
  capsuleLabel: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  capsuleText: {
    color: theme.colors.textFaint,
    fontSize: 10,
    fontWeight: '300',
    letterSpacing: 0.5,
  },
  capsuleTextActive: {
    color: theme.colors.text,
    fontWeight: '500',
  },
  modeBtn: {
    paddingHorizontal: theme.spacing.sm, paddingVertical: 3,
    borderWidth: 1, borderColor: theme.colors.border,
  },
  modeBtnActive: {
    backgroundColor: theme.colors.surfaceAlt,
    borderColor: theme.colors.text,
  },
  modeBtnText: {
    color: theme.colors.textFaint, fontSize: 10,
    fontWeight: '300', letterSpacing: 0.5,
  },
  modeBtnTextActive: {
    color: theme.colors.text, fontWeight: '400',
  },
  dosesToggle: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dosesBox: { width: 14, height: 14, borderRadius: 3, borderWidth: 1, borderColor: theme.colors.textMuted, justifyContent: 'center', alignItems: 'center' },
  dosesLabel: { color: theme.colors.textMuted, fontSize: 11, fontWeight: '300' },
  perPriseToggle: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  perPriseBox: { width: 14, height: 14, borderRadius: 3, borderWidth: 1, borderColor: theme.colors.textMuted, justifyContent: 'center', alignItems: 'center' },
  perPriseLabel: { color: theme.colors.textMuted, fontSize: 11, fontWeight: '300' },
  infoOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', paddingHorizontal: theme.spacing.lg },
  infoCard: { backgroundColor: theme.colors.surface, borderRadius: 6, padding: theme.spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  infoTitle: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '400', letterSpacing: 0.5, marginBottom: theme.spacing.md },
  infoText: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 20, marginBottom: theme.spacing.lg },
  infoEmphasis: { color: theme.colors.text, fontWeight: '400' },
  infoClose: { alignSelf: 'flex-end', paddingVertical: theme.spacing.sm },
  infoCloseText: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '400', letterSpacing: 1 },
  emptyChart: { height: 80, justifyContent: 'center', alignItems: 'center' },
  emptyChartText: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', fontStyle: 'italic', textAlign: 'center' },
  dosageRow: { flexDirection: 'row', gap: theme.spacing.md },
  dosageCell: { flex: 1, alignItems: 'center', paddingVertical: theme.spacing.sm },
  dosageValue: { color: theme.colors.text, fontSize: theme.font.sizes.lg, fontWeight: '300', fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
  dosageLabel: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', letterSpacing: 0.5, textTransform: 'lowercase', marginTop: 2 },
});
