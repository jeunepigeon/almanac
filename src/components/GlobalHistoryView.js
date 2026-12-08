import { useState, useMemo, useCallback, memo } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity,
} from 'react-native';
import { theme } from '../theme';
import { formatDateLong } from '../utils/dates';
import PriseRow from './PriseRow';
import ConfirmModal from './ConfirmModal';
import haptics from '../utils/haptics';
import { formatDateTime } from '../utils/dates';
import { useStore } from '../store';
import { resolveKinetic } from '../utils/kinetics';
import { ROUTE_LABELS } from '../data/kinetics';
import { marquer, chrono } from '../utils/perfLog';

// 1.89 : le bloc d'un jour devient un composant mémoïsé. Il était recréé en ligne dans
// renderItem, donc React le reconstruisait entièrement à chaque rendu de la liste.
const JourBloc = memo(function JourBloc({ item, substancesById, voieDe, onTap, onEdit, onDelete }) {
  return (
    <View>
      <Text style={styles.dayHeader}>{formatDateLong(item.dayTs)}</Text>
      {item.items.map((c) => {
        const sid = c.substanceId ?? c.substance_id;
        const sub = substancesById?.[sid];
        return (
          <PriseRow
            key={c.id}
            timestamp={c.timestamp}
            color={sub?.color}
            nom={sub?.name || '—'}
            voie={voieDe(c)}
            dosage={c.dosage}
            notes={c.notes}
            droite="compteur"
            onPress={() => onTap?.(c)}
            onEdit={() => onEdit?.(c)}
            onDelete={() => onDelete?.(c, sub)}
          />
        );
      })}
    </View>
  );
});

export default function GlobalHistoryView({
  consumptions, substancesById, onTapConsumption, onEditConsumption, onDeleteConsumption,
}) {
  const [selectedSet, setSelectedSet] = useState(null);
  const [aSupprimer, setASupprimer] = useState(null);
  // identités stables : sans ça, renderItem change à chaque rendu et la liste refait tout
  const rendreJour = useCallback(({ item }) => (
    <JourBloc
      item={item}
      substancesById={substancesById}
      voieDe={voieDe}
      onTap={onTapConsumption}
      onEdit={onEditConsumption}
      onDelete={(c, sub) => setASupprimer({ c, sub })}
    />
  ), [substancesById, onTapConsumption, onEditConsumption]); // eslint-disable-line
  const customKinetics = useStore((s) => s.customKinetics);
  // 1.72 : la voie est désormais affichée dans les listes — c'est elle qui détermine la courbe
  // 1.73 : pas de repli sur la favorite — une prise d'avant les cinétiques affichait une voie
  // qu'on ne lui avait jamais donnée. 1.79 : mémo par identifiant, la liste résolvait la
  // cinétique une fois par ligne et à chaque rendu pour une poignée de résultats distincts.
  const voies = useMemo(() => new Map(), [customKinetics]);
  const voieDe = (c) => {
    const id = c.kineticId || null;
    if (!id) return null;
    if (voies.has(id)) return voies.get(id);
    const k = resolveKinetic(id, customKinetics);
    const v = k ? (ROUTE_LABELS[k.route] || k.name || null) : null;
    voies.set(id, v);
    return v;
  };

  const presentSubstances = useMemo(() => {
    if (!consumptions) return [];
    const ids = new Set();
    for (const c of consumptions) {
      const sid = c.substanceId ?? c.substance_id;
      if (sid) ids.add(sid);
    }
    return Array.from(ids)
      .map((id) => substancesById?.[id])
      .filter(Boolean)
      .sort((a, b) => a.color.localeCompare(b.color));
  }, [consumptions, substancesById]);

  const filtered = useMemo(() => chrono('recherche globale : filtrage', () => {
    if (!consumptions) return null;
    if (!selectedSet) return consumptions; // Toutes

    // Pour chaque jour, regroupe les substances consommées
    const subsByDay = new Map();
    for (const c of consumptions) {
      const d = new Date(c.timestamp);
      d.setHours(0, 0, 0, 0);
      const dayKey = d.getTime();
      const sid = c.substanceId ?? c.substance_id;
      if (!subsByDay.has(dayKey)) subsByDay.set(dayKey, new Set());
      subsByDay.get(dayKey).add(sid);
    }

    // Garde uniquement les jours qui contiennent TOUTES les substances cochées (AND)
    const matchingDays = new Set();
    for (const [day, subs] of subsByDay.entries()) {
      let allMatch = true;
      for (const wanted of selectedSet) {
        if (!subs.has(wanted)) { allMatch = false; break; }
      }
      if (allMatch) matchingDays.add(day);
    }

    // Pour ces jours, on retourne uniquement les consos des substances cochées
    return consumptions.filter((c) => {
      const d = new Date(c.timestamp);
      d.setHours(0, 0, 0, 0);
      const sid = c.substanceId ?? c.substance_id;
      return matchingDays.has(d.getTime()) && selectedSet.has(sid);
    });
  }), [consumptions, selectedSet]);

  const grouped = useMemo(() => chrono('recherche globale : regroupement par jour', () => {
    if (!filtered) return [];
    const map = new Map();
    for (const c of filtered) {
      const d = new Date(c.timestamp);
      d.setHours(0, 0, 0, 0);
      const key = d.getTime();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([k, items]) => ({
        dayTs: k,
        items: items.sort((a, b) => a.timestamp - b.timestamp),
      }));
  }), [filtered]);

  const toggleSubstance = (subId) => {
    setSelectedSet((prev) => {
      if (!prev) return new Set([subId]);
      const next = new Set(prev);
      if (next.has(subId)) next.delete(subId);
      else next.add(subId);
      if (next.size === 0) return null;
      return next;
    });
  };

  const selectAll = () => setSelectedSet(null);

  if (!consumptions || consumptions.length === 0) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.placeholderText}>Aucune consommation enregistrée</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* 1.74 : les pastilles de filtre défilent avec la liste au lieu de rester collées en
          haut — sur une longue liste elles mangeaient la place pour rien */}
      <FlatList keyboardShouldPersistTaps="handled"
        data={grouped}
        keyExtractor={(item) => String(item.dayTs)}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={(
          <View>
            <View style={styles.pillsRow}>
        <Pill
          label="Toutes"
          active={selectedSet === null}
          color={theme.colors.text}
          onPress={selectAll}
        />
            {presentSubstances.map((sub) => (
              <Pill
                key={sub.id}
                label={sub.name}
                color={sub.color}
                active={selectedSet !== null && selectedSet.has(sub.id)}
                onPress={() => toggleSubstance(sub.id)}
              />
            ))}
            </View>
            {/* 1.63 : nombre de résultats (jours où toutes les substances cochées sont présentes ensemble) */}
            <Text style={styles.count}>{countLine(grouped.length, filtered ? filtered.length : 0)}</Text>
          </View>
        )}
        ListEmptyComponent={(
          <View style={styles.placeholder}>
            <Text style={styles.placeholderText}>Aucune conso correspondante</Text>
          </View>
        )}
        renderItem={rendreJour}
        // 1.89 : la liste n'avait AUCUN réglage de fenêtrage, donc les valeurs par défaut de
        // React Native s'appliquaient — windowSize 21, soit vingt et un écrans de contenu
        // gardés montés. Avec 692 journées et plusieurs lignes chacune, c'est ce que RN
        // signalait avec « large list that is slow to update ».
        windowSize={7}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        updateCellsBatchingPeriod={60}
        onScrollBeginDrag={() => marquer('recherche globale : début de glissement')}
        onMomentumScrollEnd={() => marquer('recherche globale : fin de glissement')}
        />

      <ConfirmModal
        visible={!!aSupprimer}
        title="Supprimer cette prise ?"
        message={aSupprimer
          ? `${aSupprimer.sub?.name || ''} · ${formatDateTime(aSupprimer.c.timestamp)}\nLa prise sera supprimée définitivement.`
          : ''}
        cancelLabel="Annuler"
        confirmLabel="Supprimer"
        destructive
        onCancel={() => setASupprimer(null)}
        onConfirm={async () => {
          const p = aSupprimer;
          setASupprimer(null);
          if (p) { haptics.success(); await onDeleteConsumption?.(p.c); }
        }}
      />
    </View>
  );
}

export function countLine(days, prises) {
  return `${days} jour${days > 1 ? 's' : ''} · ${prises} prise${prises > 1 ? 's' : ''}`;
}

function Pill({ label, color, active, onPress }) {
  // Convert hex to rgba with alpha for semi-transparent bg
  const hexToRgba = (hex, alpha) => {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.pill,
        { borderColor: color },
        active && { backgroundColor: hexToRgba(color, 0.4) },
      ]}
      activeOpacity={0.7}
    >
      <Text
        style={[
          styles.pillText,
          { color: active ? '#FFFFFF' : color },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: theme.spacing.sm,
    paddingBottom: 2,
    alignItems: 'center',
  },
  // 1.76 : pastilles nettement réduites — elles prenaient deux lignes dès qu'il y avait
  // quelques substances, et mangeaient le haut de la liste
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 0,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginRight: 6,
    marginBottom: 6,
    height: 22,
    justifyContent: 'center',
  },
  pillText: {
    fontSize: theme.font.sizes.xs,
    fontWeight: '400',
    letterSpacing: 0.5,
  },
  count: {
    color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '300', letterSpacing: 0.5,
    marginTop: -2, fontVariant: ['tabular-nums'],
  },
  listContent: { paddingHorizontal: theme.spacing.lg, paddingBottom: 60 },
  dayHeader: {
    color: theme.colors.textMuted,
    fontSize: theme.font.sizes.xs,
    fontWeight: '400',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  placeholderText: {
    color: theme.colors.textFaint,
    fontSize: theme.font.sizes.sm,
    fontWeight: '300',
    fontStyle: 'italic',
  },
});
