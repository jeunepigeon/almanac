// Éditeur de cinétique personnalisée (1.65).
// Un aperçu de la courbe, non manipulable, et quatre durées en champs. Le glissement des points
// a été retiré : il suivait mal le doigt et déplacer une poignée bougeait les suivantes.
// La forme de la montée et de la descente n'est pas réglable, elle est la même partout.
// Le plateau se saisit en minutes ou en heures : de 5 min à 50 h selon les substances.
import { useMemo, useRef, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Animated,
  Dimensions, Keyboard,
} from 'react-native';
import Svg, { Path, Line, Circle } from 'react-native-svg';
import { theme } from '../theme';
import { valeur, dureeTotale, RESIDU } from '../utils/kinetics';
import haptics from '../utils/haptics';

const { width: SCREEN_W } = Dimensions.get('window');
const GRAPH_W = Math.min(SCREEN_W - 72, 330);
const GRAPH_H = 118;
const PAD_T = 10;
const PAD_B = 10;
const MIN_PHASE = 1;
const MAX_TOTAL = 72 * 60;    // garde-fou : 72 h d'effets

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (t) => {
  const v = parseFloat(String(t).replace(',', '.'));
  return Number.isFinite(v) ? v : 0;
};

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
  const [k, setK] = useState(() => ({ d: 20, m: 30, p: 60, s: 90, hl: 3, elim: 'exp', ...initial }));
  const [nom, setNom] = useState(initial?.name || '');
  const [manque, setManque] = useState(false);     // nom vide au moment de valider
  // Heures seulement si la valeur tombe juste, sinon 268 min s'afficherait « 4.47 h »
  const [plateauH, setPlateauH] = useState(() => {
    const p0 = initial?.p ?? 60;
    return p0 >= 180 && p0 % 30 === 0;
  });
  // Saisie laissée telle quelle pendant la frappe : borner à chaque caractère faisait
  // réapparaître un « 1 » dès qu'on effaçait tout
  const [brut, setBrut] = useState({});
  const secousse = useRef(new Animated.Value(0)).current;

  const effets = k.d + k.m + k.p + k.s;
  const total = Math.min(dureeTotale(k), effets * 1.8 + 60);

  const chemin = useMemo(() => {
    const X = (t) => 2 + (t / total) * (GRAPH_W - 4);
    const Y = (v) => PAD_T + (GRAPH_H - PAD_T - PAD_B) * (1 - v);
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * total;
      pts.push(`${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(valeur(k, t)).toFixed(1)}`);
    }
    return { d: pts.join(' '), X, Y };
  }, [k.d, k.m, k.p, k.s, k.hl, k.elim, total]);

  const bornes = [
    [k.d, 0], [k.d + k.m, 1], [k.d + k.m + k.p, 1], [effets, RESIDU],
  ];

  // Valide une saisie en sortie de champ ; p peut être en heures
  const poser = (key, txt) => {
    const brute = num(txt);
    const v = key === 'p' && plateauH ? brute * 60 : brute;
    const mini = key === 'd' ? 0 : MIN_PHASE;
    setK((prev) => ({ ...prev, [key]: clamp(Math.round(v), mini, MAX_TOTAL) }));
    setBrut((b) => ({ ...b, [key]: undefined }));
  };

  const champ = (key, label) => {
    const heures = key === 'p' && plateauH;
    const affiche = brut[key] !== undefined
      ? brut[key]
      : String(heures ? +(k[key] / 60).toFixed(2) : k[key]);
    return (
      <View style={styles.champ} key={key}>
        <Text style={styles.champLabel}>{label}</Text>
        <View style={styles.champBox}>
          <TextInput
            value={affiche}
            onChangeText={(t) => setBrut((b) => ({ ...b, [key]: t }))}
            onBlur={() => poser(key, affiche)}
            onSubmitEditing={() => poser(key, affiche)}
            keyboardType="numeric"
            style={styles.champInput}
            selectTextOnFocus
          />
          {key === 'p' ? (
            <TouchableOpacity
              onPress={() => {
                poser('p', affiche);
                setPlateauH((v) => !v);
                haptics.selection();
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.champUnitBtn}>{plateauH ? 'h ▾' : 'min ▾'}</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.champUnit}>min</Text>
          )}
        </View>
      </View>
    );
  };

  const nomClean = nom.trim();

  const valider = () => {
    if (!nomClean) {
      // Le champ était trop discret : secousse, vibration et cadre rouge
      setManque(true);
      haptics.error();
      Keyboard.dismiss();
      Animated.sequence([
        Animated.timing(secousse, { toValue: 1, duration: 55, useNativeDriver: true }),
        Animated.timing(secousse, { toValue: -1, duration: 55, useNativeDriver: true }),
        Animated.timing(secousse, { toValue: 0.6, duration: 55, useNativeDriver: true }),
        Animated.timing(secousse, { toValue: 0, duration: 55, useNativeDriver: true }),
      ]).start();
      return;
    }
    // Les champs encore en cours de frappe sont validés avant d'enregistrer
    const fin = { ...k };
    for (const key of ['d', 'm', 'p', 's']) {
      if (brut[key] === undefined) continue;
      const v = key === 'p' && plateauH ? num(brut[key]) * 60 : num(brut[key]);
      fin[key] = clamp(Math.round(v), key === 'd' ? 0 : MIN_PHASE, MAX_TOTAL);
    }
    if (brut.hl !== undefined) fin.hl = clamp(num(brut.hl), 0.1, 200);
    onConfirm?.({ ...fin, name: nomClean, elim: 'exp' });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{titre}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 440 }}>
            <Animated.View
              style={[
                styles.field,
                manque && styles.fieldManque,
                { transform: [{ translateX: secousse.interpolate({ inputRange: [-1, 1], outputRange: [-7, 7] }) }] },
              ]}
            >
              <TextInput
                value={nom}
                onChangeText={(t) => { setNom(t); if (manque && t.trim()) setManque(false); }}
                placeholder="Nom de la cinétique"
                placeholderTextColor={manque ? theme.colors.danger : theme.colors.textMuted}
                style={styles.input}
                maxLength={28}
                autoCorrect={false}
              />
            </Animated.View>

            <View style={styles.apercu}>
              <Svg width={GRAPH_W} height={GRAPH_H}>
                <Line
                  x1={2} y1={chemin.Y(0)} x2={GRAPH_W - 2} y2={chemin.Y(0)}
                  stroke={theme.colors.border} strokeWidth={1}
                />
                {bornes.map(([t], i) => (
                  <Line
                    key={i}
                    x1={chemin.X(t)} y1={PAD_T} x2={chemin.X(t)} y2={chemin.Y(0)}
                    stroke={theme.colors.border} strokeWidth={1} strokeDasharray="2 3"
                  />
                ))}
                <Path
                  d={`${chemin.d} L${chemin.X(total).toFixed(1)} ${chemin.Y(0)} L2 ${chemin.Y(0)} Z`}
                  fill={theme.colors.text} opacity={0.14}
                />
                <Path d={chemin.d} stroke={theme.colors.text} strokeWidth={1.6} fill="none" />
                {bornes.map(([t, v], i) => (
                  <Circle
                    key={i} cx={chemin.X(t)} cy={chemin.Y(v)} r={3.5}
                    fill={theme.colors.background} stroke={theme.colors.text} strokeWidth={1.4}
                  />
                ))}
              </Svg>
            </View>

            <View style={styles.recap}>
              <View style={styles.recapBloc}>
                <Text style={styles.recapVal}>{dureeTxt(effets)}</Text>
                <Text style={styles.recapLab}>d&apos;effets</Text>
              </View>
              <View style={styles.recapSep} />
              <View style={styles.recapBloc}>
                <Text style={styles.recapVal}>{`${k.hl} h`}</Text>
                <Text style={styles.recapLab}>de demi-vie</Text>
              </View>
            </View>

            <View style={styles.grid}>
              {champ('d', 'Début')}
              {champ('m', 'Montée')}
              {champ('p', 'Plateau')}
              {champ('s', 'Descente')}
              <View style={styles.champ}>
                <Text style={styles.champLabel}>Demi-vie</Text>
                <View style={styles.champBox}>
                  <TextInput
                    value={brut.hl !== undefined ? brut.hl : String(k.hl)}
                    onChangeText={(t) => setBrut((b) => ({ ...b, hl: t }))}
                    onBlur={() => {
                      setK((prev) => ({ ...prev, hl: clamp(num(brut.hl ?? k.hl), 0.1, 200) }));
                      setBrut((b) => ({ ...b, hl: undefined }));
                    }}
                    keyboardType="numeric"
                    style={styles.champInput}
                    selectTextOnFocus
                  />
                  <Text style={styles.champUnit}>h</Text>
                </View>
              </View>
            </View>

            <Text style={styles.note}>
              Début : rien de perceptible. Montée, plateau, descente : la durée des effets. Demi-vie :
              la décroissance résiduelle qui suit, bien plus longue.
            </Text>
          </ScrollView>

          <TouchableOpacity style={styles.primary} onPress={valider} activeOpacity={0.8}>
            <Text style={styles.primaryText}>Enregistrer</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onCancel} style={styles.annuler}>
            <Text style={styles.cancel}>Annuler</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
  card: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 10, padding: theme.spacing.lg, maxHeight: '100%', borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '600', textAlign: 'center', marginBottom: theme.spacing.md, letterSpacing: 0.3 },
  field: { borderBottomWidth: 1, borderBottomColor: theme.colors.border, marginBottom: theme.spacing.md },
  fieldManque: { borderBottomColor: theme.colors.danger },
  input: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', paddingVertical: theme.spacing.sm },
  apercu: { alignSelf: 'center' },
  recap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: theme.spacing.sm, marginBottom: theme.spacing.md },
  recapBloc: { alignItems: 'center', paddingHorizontal: theme.spacing.md },
  recapVal: { color: theme.colors.text, fontSize: theme.font.sizes.lg, fontWeight: '300' },
  recapLab: { color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '300', marginTop: 1 },
  recapSep: { width: StyleSheet.hairlineWidth, height: 26, backgroundColor: theme.colors.border },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  champ: { flexGrow: 1, flexBasis: '45%', marginBottom: theme.spacing.sm },
  champLabel: { color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '300', marginBottom: 2 },
  champBox: { flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  champInput: { flex: 1, color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', paddingVertical: 6 },
  champUnit: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
  champUnitBtn: { color: theme.colors.text, fontSize: theme.font.sizes.sm, fontWeight: '300', paddingVertical: 6 },
  note: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', lineHeight: 15, marginTop: theme.spacing.xs },
  primary: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.text, borderRadius: 8, paddingVertical: 12, marginTop: theme.spacing.md },
  primaryText: { color: theme.colors.background, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
  annuler: { alignSelf: 'center', paddingTop: theme.spacing.md, paddingHorizontal: theme.spacing.lg },
  cancel: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
});
