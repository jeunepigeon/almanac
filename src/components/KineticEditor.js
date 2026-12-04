// Éditeur de cinétique personnalisée (1.64).
// Quatre poignées sur la courbe (fin du début, fin de la montée, fin du plateau, fin de la
// descente) et les mêmes durées en champs : on règle au doigt ou au chiffre, c'est la même valeur.
// La forme de la montée et de la descente n'est pas réglable — elle est la même partout.
import { useMemo, useRef, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, Pressable, ScrollView,
  PanResponder, Dimensions,
} from 'react-native';
import Svg, { Path, Line, Circle, Text as SvgText, G } from 'react-native-svg';
import { theme } from '../theme';
import { valeur, dureeTotale, RESIDU } from '../utils/kinetics';
import { ROUTE_LABELS } from '../data/kinetics';

const { width: SCREEN_W } = Dimensions.get('window');
const GRAPH_W = Math.min(SCREEN_W - 64, 340);
const GRAPH_H = 150;
const PAD_B = 22;
const PAD_T = 12;
const MIN_PHASE = 1;          // minutes
const MAX_TOTAL = 72 * 60;    // garde-fou : 72 h d'effets

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (s) => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : 0; };

// Durée lisible : 45 min, 2 h, 3 h 30
export function dureeTxt(min) {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r}` : `${h} h`;
}

export default function KineticEditor({
  visible, initial, titre = 'Modifier la cinétique', onConfirm, onCancel,
}) {
  const [k, setK] = useState(() => ({
    name: '', d: 20, m: 30, p: 60, s: 90, hl: 3, elim: 'exp', dose: null, unit: 'mg', ...initial,
  }));
  const [nom, setNom] = useState(initial?.name || '');
  const [drag, setDrag] = useState(null);

  const effets = k.d + k.m + k.p + k.s;
  // La courbe est dessinée sur les effets + un bout de queue, pour que la demi-vie se voie
  const total = Math.min(dureeTotale(k), effets * 1.8 + 60);
  const X = (t) => 2 + (t / total) * (GRAPH_W - 4);
  const Y = (v) => PAD_T + (GRAPH_H - PAD_T - PAD_B) * (1 - v);
  const minParPx = total / (GRAPH_W - 4);

  const chemin = useMemo(() => {
    const n = 140;
    const d = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * total;
      d.push(`${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(valeur(k, t)).toFixed(1)}`);
    }
    return d.join(' ');
  }, [k.d, k.m, k.p, k.s, k.hl, k.elim, total]);

  // Les quatre bornes déplaçables, dans l'ordre
  const bornes = [
    { key: 'd', t: k.d, v: 0, label: 'Début' },
    { key: 'm', t: k.d + k.m, v: 1, label: 'Montée' },
    { key: 'p', t: k.d + k.m + k.p, v: 1, label: 'Plateau' },
    { key: 's', t: effets, v: RESIDU, label: 'Descente' },
  ];

  // Une poignée ne déplace que sa propre phase : les suivantes gardent leur durée
  const bougeBorne = useRef({});
  const poignee = (key, i) => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { bougeBorne.current = { ...k }; setDrag(key); },
    onPanResponderMove: (_e, g) => {
      const base = bougeBorne.current;
      const dt = g.dx * minParPx;
      const avant = i === 0 ? 0 : [base.d, base.d + base.m, base.d + base.m + base.p][i - 1];
      const cible = clamp(
        (i === 0 ? base.d : [base.d + base.m, base.d + base.m + base.p, base.d + base.m + base.p + base.s][i - 1]) + dt,
        avant + (i === 0 ? 0 : MIN_PHASE),
        MAX_TOTAL
      );
      setK((prev) => ({ ...prev, [key]: Math.round(Math.max(i === 0 ? 0 : MIN_PHASE, cible - avant)) }));
    },
    onPanResponderRelease: () => setDrag(null),
    onPanResponderTerminate: () => setDrag(null),
  });
  const resp = useRef({
    d: poignee('d', 0), m: poignee('m', 1), p: poignee('p', 2), s: poignee('s', 3),
  });

  const champ = (key, label) => (
    <View style={styles.champ} key={key}>
      <Text style={styles.champLabel}>{label}</Text>
      <View style={styles.champBox}>
        <TextInput
          value={String(k[key])}
          onChangeText={(t) => setK((prev) => ({
            ...prev,
            [key]: clamp(Math.round(num(t)), key === 'd' ? 0 : MIN_PHASE, MAX_TOTAL),
          }))}
          keyboardType="numeric"
          style={styles.champInput}
          selectTextOnFocus
        />
        <Text style={styles.champUnit}>min</Text>
      </View>
    </View>
  );

  const nomClean = nom.trim();
  const valide = nomClean.length > 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onCancel}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{titre}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 460 }}>
            <View style={styles.field}>
              <TextInput
                value={nom}
                onChangeText={setNom}
                placeholder="Nom de la cinétique"
                placeholderTextColor={theme.colors.textFaint}
                style={styles.input}
                maxLength={28}
                autoCorrect={false}
              />
            </View>

            <View style={{ alignSelf: 'center' }}>
              <Svg width={GRAPH_W} height={GRAPH_H}>
                <Line
                  x1={2} y1={Y(0)} x2={GRAPH_W - 2} y2={Y(0)}
                  stroke={theme.colors.border} strokeWidth={1}
                />
                {bornes.map((b) => (
                  <Line
                    key={b.key}
                    x1={X(b.t)} y1={PAD_T} x2={X(b.t)} y2={Y(0)}
                    stroke={theme.colors.border} strokeWidth={1} strokeDasharray="2 3"
                  />
                ))}
                <Path d={`${chemin} L${X(total).toFixed(1)} ${Y(0)} L2 ${Y(0)} Z`} fill={theme.colors.text} opacity={0.14} />
                <Path d={chemin} stroke={theme.colors.text} strokeWidth={1.6} fill="none" />
                {bornes.map((b, i) => (
                  <G key={b.key}>
                    <Circle
                      cx={X(b.t)} cy={Y(b.v)} r={drag === b.key ? 7 : 5}
                      fill={theme.colors.background}
                      stroke={theme.colors.text} strokeWidth={1.6}
                    />
                    {/* un libellé seulement si la phase est assez large pour le lire */}
                    {(X(b.t) - X(i === 0 ? 0 : bornes[i - 1].t)) > 34 && (
                      <SvgText
                        x={(X(b.t) + X(i === 0 ? 0 : bornes[i - 1].t)) / 2}
                        y={GRAPH_H - 6}
                        fontSize="9" fill={theme.colors.textFaint} textAnchor="middle"
                      >
                        {b.label}
                      </SvgText>
                    )}
                  </G>
                ))}
              </Svg>
              {/* zones tactiles au-dessus des poignées (le SVG ne reçoit pas les gestes) */}
              {bornes.map((b) => (
                <View
                  key={b.key}
                  {...resp.current[b.key].panHandlers}
                  style={[styles.grab, { left: X(b.t) - 18, top: Y(b.v) - 18 }]}
                />
              ))}
            </View>

            <Text style={styles.recap}>
              {`Effets ${dureeTxt(effets)} · demi-vie ${k.hl} h`}
            </Text>

            <View style={styles.grid}>
              {champ('d', 'Début')}
              {champ('m', 'Montée')}
              {champ('p', 'Plateau')}
              {champ('s', 'Descente')}
            </View>

            <View style={styles.grid}>
              <View style={styles.champ}>
                <Text style={styles.champLabel}>Demi-vie</Text>
                <View style={styles.champBox}>
                  <TextInput
                    value={String(k.hl)}
                    onChangeText={(t) => setK((p) => ({ ...p, hl: clamp(num(t), 0.1, 200) }))}
                    keyboardType="numeric"
                    style={styles.champInput}
                    selectTextOnFocus
                  />
                  <Text style={styles.champUnit}>h</Text>
                </View>
              </View>
              <View style={styles.champ}>
                <Text style={styles.champLabel}>Dose habituelle</Text>
                <View style={styles.champBox}>
                  <TextInput
                    value={k.dose == null ? '' : String(k.dose)}
                    onChangeText={(t) => setK((p) => ({ ...p, dose: t.trim() ? num(t) : null }))}
                    keyboardType="numeric"
                    placeholder="—"
                    placeholderTextColor={theme.colors.textFaint}
                    style={styles.champInput}
                    selectTextOnFocus
                  />
                  <TextInput
                    value={k.unit || ''}
                    onChangeText={(t) => setK((p) => ({ ...p, unit: t }))}
                    style={[styles.champUnit, styles.champUnitInput]}
                    maxLength={6}
                    autoCorrect={false}
                  />
                </View>
              </View>
            </View>

            <Text style={styles.note}>
              La dose habituelle sert d'échelle : une prise deux fois plus forte monte deux fois
              plus haut. Sans dosage renseigné, la courbe reste à hauteur de référence.
            </Text>

            <TouchableOpacity
              style={styles.elimRow}
              onPress={() => setK((p) => (p.elim === 'lin'
                ? { ...p, elim: 'exp', hl: p.hl > 0 ? p.hl : 1 }
                : { ...p, elim: 'lin' }))}
              activeOpacity={0.7}
            >
              <Text style={styles.champLabel}>Élimination</Text>
              <Text style={styles.elimVal}>
                {k.elim === 'lin' ? "Constante (type alcool)" : 'Demi-vie'}
              </Text>
            </TouchableOpacity>
            {k.elim === 'lin' && (
              <Text style={styles.note}>
                Les prises ne s'additionnent pas comme les autres : deux doses mettent deux fois
                plus de temps à être éliminées.
              </Text>
            )}
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity onPress={onCancel}><Text style={styles.cancel}>Annuler</Text></TouchableOpacity>
            <TouchableOpacity
              disabled={!valide}
              onPress={() => onConfirm?.({ ...k, name: nomClean })}
            >
              <Text style={[styles.confirm, !valide && { opacity: 0.35 }]}>Enregistrer</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export { ROUTE_LABELS };

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.md },
  card: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 14, padding: theme.spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.lg, fontWeight: '300', marginBottom: theme.spacing.md },
  field: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border, marginBottom: theme.spacing.md },
  input: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', paddingVertical: theme.spacing.sm },
  grab: { position: 'absolute', width: 36, height: 36 },
  recap: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', textAlign: 'center', marginTop: theme.spacing.xs, marginBottom: theme.spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  champ: { flexGrow: 1, flexBasis: '45%', marginBottom: theme.spacing.sm },
  champLabel: { color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '300', marginBottom: 2 },
  champBox: { flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  champInput: { flex: 1, color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', paddingVertical: 6 },
  champUnit: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
  champUnitInput: { minWidth: 34, textAlign: 'right', paddingVertical: 6 },
  note: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', lineHeight: 15, marginBottom: theme.spacing.sm },
  elimRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: theme.spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border },
  elimVal: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.lg, marginTop: theme.spacing.md },
  cancel: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
  confirm: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '400' },
});
