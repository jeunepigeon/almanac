// 1.63 — « Logger une prise » : ouverte par le + rond de la liste, le + de Global et le + de la carte
// des 24 h. Substances triées par dernière prise (la plus récente en haut ; jamais loggées à la fin,
// dans l'ordre de la liste). Sous le nom : « il y a 3 h · 50 » (dernière prise · son dosage).
// Un tap sur la ligne (ou son + coloré) ouvre la fenêtre de prise.
import { useMemo, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '../theme';
import { useStore } from '../store';
import SubstanceIcon from './SubstanceIcon';
import BottomSheet from './BottomSheet';

export function formatDosage(n) {
  if (n == null) return null;
  return String(n).replace('.', ',');
}

// « il y a 12 min », « il y a 3 h », « il y a 2 j » (une prise dans le futur : « à venir »)
export function agoShort(ts, now = Date.now()) {
  const d = now - ts;
  if (d < 0) return 'à venir';
  const m = Math.floor(d / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.floor(h / 24);
  if (j < 365) return `il y a ${j} j`;
  const a = Math.floor(j / 365);
  return `il y a ${a} an${a > 1 ? 's' : ''}`;
}

export default function SubstancePicker({ visible, substances, onPick, onClose, title = 'Logger une prise' }) {
  const lastTimestamps = useStore((s) => s.lastTimestamps);
  const bySub = useStore((s) => s.consumptionsBySubstance);
  // heure de référence relue à chaque ouverture
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (visible) setNow(Date.now()); }, [visible]);

  const rows = useMemo(() => {
    const order = new Map(substances.map((s, i) => [s.id, i]));
    return [...substances]
      .sort((a, b) => {
        const ta = (lastTimestamps || {})[a.id] || 0; const tb = (lastTimestamps || {})[b.id] || 0;
        if (ta !== tb) return tb - ta;
        return order.get(a.id) - order.get(b.id);
      })
      .map((sub) => {
        const last = (bySub[sub.id] || [])[0];
        let line = null;
        if (last) {
          const dos = formatDosage(last.dosage);
          line = dos != null ? `${agoShort(last.timestamp, now)} · ${dos}` : agoShort(last.timestamp, now);
        }
        return { sub, line };
      });
  }, [substances, lastTimestamps, bySub, now]);

  return (
    <BottomSheet visible={visible} title={title} onClose={onClose}>
      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Aucune substance disponible</Text>
        </View>
      ) : (
        <FlatList keyboardShouldPersistTaps="handled"
          data={rows}
          keyExtractor={(r) => r.sub.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item: { sub, line } }) => (
            <Pressable
              onPress={() => onPick(sub)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={[styles.iconWrap, { borderColor: sub.color }]}>
                <SubstanceIcon iconId={sub.icon} size={18} color={sub.color} />
              </View>
              <View style={styles.texts}>
                <Text style={styles.rowName} numberOfLines={1}>{sub.name}</Text>
                {line ? <Text style={styles.rowLine} numberOfLines={1}>{line}</Text> : null}
              </View>
              <View style={styles.plus}>
                <MaterialCommunityIcons name="plus" size={26} color={sub.color} />
              </View>
            </Pressable>
          )}
        />
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  empty: { paddingVertical: theme.spacing.lg, alignItems: 'center' },
  emptyText: { color: theme.colors.textFaint, fontSize: theme.font.sizes.md, fontWeight: '300', fontStyle: 'italic' },
  listContent: { paddingBottom: theme.spacing.sm },
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: theme.spacing.lg, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border,
    gap: theme.spacing.md,
  },
  rowPressed: { backgroundColor: theme.colors.surfaceAlt },
  iconWrap: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, justifyContent: 'center', alignItems: 'center' },
  texts: { flex: 1 },
  rowName: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', letterSpacing: 0.5 },
  rowLine: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', marginTop: 2, fontVariant: ['tabular-nums'] },
  // 1.105 — « + » nu à la couleur de la substance, sans cerclage (le carré ne sert qu'à l'alignement)
  plus: { width: 28, height: 28, justifyContent: 'center', alignItems: 'center' },
});
