// Éditeur de cinétique personnalisée (1.67).
// Aperçu non manipulable, puis cinq lignes de même largeur : libellé, valeur, unité. Le nom
// est en bas, juste avant le bouton. Pas de défilement, tout tient dans la fenêtre.
// Le plateau se saisit en heures par défaut, deux pastilles h / min pour basculer : la bascule
// garde le nombre affiché, donc 5 min devient 5 h et pas 300 min.
// Une valeur au-dessus du plafond est ramenée tout de suite, sans attendre la validation.
import { useMemo, useRef, useState, useEffect} from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, Animated, Dimensions, Keyboard,
} from 'react-native';
import Svg, { Path, Line, Circle } from 'react-native-svg';
import { theme } from '../theme';
import { valeur, dureeTotale } from '../utils/kinetics';
import haptics from '../utils/haptics';
import { marquer } from '../utils/perfLog';

const { width: SCREEN_W } = Dimensions.get('window');
const GRAPH_W = Math.min(SCREEN_W - 72, 330);
const GRAPH_H = 104;
const PAD_T = 10;
const PAD_B = 10;
const MIN_PHASE = 1;
const MAX_MIN = 7 * 24 * 60;   // 7 jours

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (t) => {
  const v = parseFloat(String(t).replace(',', '.'));
  return Number.isFinite(v) ? v : 0;
};
const fmt = (v) => String(+Number(v).toFixed(2)).replace('.', ',');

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
  useEffect(() => { marquer(`éditeur de cinétique : ${visible ? 'ouverture' : 'fermeture'}`); }, [visible]);
  const [k, setK] = useState(() => ({ d: 20, m: 30, p: 180, s: 90, hl: 3, elim: 'exp', ...initial }));
  const [nom, setNom] = useState(initial?.name || '');
  const [manque, setManque] = useState(false);
  const [plateauH, setPlateauH] = useState(true);
  const [brut, setBrut] = useState({});          // saisie en cours, laissée telle quelle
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
  }, [k.d, k.m, k.p, k.s, k.hl, k.elim, k.drop, total]);

  const finPlateau = k.d + k.m + k.p;
  const bornes = [
    [k.d, 0], [k.d + k.m, 1], [finPlateau, 1], [effets, valeur(k, effets)],
  ];

  const maxiAffiche = (key) => {
    if (key === 'hl') return 400;
    return key === 'p' && plateauH ? MAX_MIN / 60 : MAX_MIN;
  };

  // Converti à la frappe pour que la courbe suive, et borné tout de suite s'il y a dépassement
  const saisir = (key, txt) => {
    if (txt.trim() === '') { setBrut((b) => ({ ...b, [key]: txt })); return; }
    const brute = num(txt);
    const maxi = maxiAffiche(key);
    const trop = brute > maxi;
    setBrut((b) => ({ ...b, [key]: trop ? fmt(maxi) : txt }));
    const v = Math.min(brute, maxi);
    if (key === 'hl') { setK((p) => ({ ...p, hl: clamp(v, 0.1, 400) })); return; }
    const enMin = key === 'p' && plateauH ? v * 60 : v;
    setK((p) => ({ ...p, [key]: clamp(Math.round(enMin), key === 'd' ? 0 : MIN_PHASE, MAX_MIN) }));
    if (trop) haptics.light();
  };
  const poser = (key) => setBrut((b) => ({ ...b, [key]: undefined }));

  const affiche = (key) => {
    if (brut[key] !== undefined) return brut[key];
    if (key === 'hl') return fmt(k.hl);
    if (key === 'p' && plateauH) return fmt(k.p / 60);
    return String(k[key]);
  };

  // La bascule garde le nombre lu à l'écran : 5 min devient 5 h
  const basculer = (enH) => {
    if (enH === plateauH) return;
    const lu = num(affiche('p'));
    poser('p');
    setPlateauH(enH);
    setK((p) => ({ ...p, p: clamp(Math.round(enH ? lu * 60 : lu), MIN_PHASE, MAX_MIN) }));
    haptics.selection();
  };

  const ligne = (key, label, unite) => (
    <View style={styles.ligne} key={key}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={affiche(key)}
        onChangeText={(t) => saisir(key, t)}
        onBlur={() => poser(key)}
        keyboardType="numeric"
        style={styles.valeur}
        selectTextOnFocus
        textAlign="right"
      />
      {key === 'p' ? (
        <View style={styles.seg}>
          {[['h', true], ['min', false]].map(([lab, enH]) => (
            <TouchableOpacity
              key={lab}
              onPress={() => basculer(enH)}
              style={[styles.sg, plateauH === enH && styles.sgOn]}
              activeOpacity={0.7}
            >
              <Text style={[styles.sgTxt, plateauH === enH && styles.sgTxtOn]}>{lab}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <View style={styles.unite}><Text style={styles.uniteTxt}>{unite}</Text></View>
      )}
    </View>
  );

  const nomClean = nom.trim();

  const valider = () => {
    if (!nomClean) {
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
    onConfirm?.({ ...k, name: nomClean, elim: 'exp' });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{titre}</Text>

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
              <Text style={styles.recapVal}>{`${fmt(k.hl)} h`}</Text>
              <Text style={styles.recapLab}>de demi-vie</Text>
            </View>
          </View>

          {ligne('d', 'Début', 'min')}
          {ligne('m', 'Montée', 'min')}
          {ligne('p', 'Plateau')}
          {ligne('s', 'Descente', 'min')}
          {ligne('hl', 'Demi-vie', 'h')}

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
  card: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 10, padding: theme.spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '600', textAlign: 'center', marginBottom: theme.spacing.md, letterSpacing: 0.3 },
  apercu: { alignSelf: 'center' },
  recap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: theme.spacing.xs, marginBottom: theme.spacing.sm },
  recapBloc: { alignItems: 'center', paddingHorizontal: theme.spacing.md },
  recapVal: { color: theme.colors.text, fontSize: theme.font.sizes.lg, fontWeight: '300' },
  recapLab: { color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '300', marginTop: 1 },
  recapSep: { width: StyleSheet.hairlineWidth, height: 26, backgroundColor: theme.colors.border },

  ligne: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  label: { flex: 1, color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
  valeur: { minWidth: 56, color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', paddingVertical: 7 },
  unite: { minWidth: 46, alignItems: 'center', backgroundColor: theme.colors.surfaceAlt, borderRadius: 4, paddingVertical: 3, paddingHorizontal: 6 },
  uniteTxt: { color: theme.colors.text, fontSize: theme.font.sizes.sm, fontWeight: '400' },
  seg: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border, borderRadius: 5, overflow: 'hidden' },
  sg: { paddingVertical: 3, paddingHorizontal: 9 },
  sgOn: { backgroundColor: theme.colors.text },
  sgTxt: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '400' },
  sgTxtOn: { color: theme.colors.background },

  field: { borderBottomWidth: 1, borderBottomColor: theme.colors.border, marginTop: theme.spacing.md },
  fieldManque: { borderBottomColor: theme.colors.danger },
  input: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', paddingVertical: theme.spacing.sm },

  primary: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.text, borderRadius: 8, paddingVertical: 12, marginTop: theme.spacing.md },
  primaryText: { color: theme.colors.background, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
  annuler: { alignSelf: 'center', paddingTop: theme.spacing.md, paddingHorizontal: theme.spacing.lg },
  cancel: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
});
