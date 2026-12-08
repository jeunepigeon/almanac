// Fenêtre de prise. 1.63 : refonte « lignes de réglage » (L-b) — une ligne par champ :
//   QUAND   « Aujourd'hui » (tap = calendrier) · « 18:20 » (tap = horloge) ; plus de bouton « maintenant »
//           (la fenêtre s'ouvre déjà à maintenant)
//   DOSAGE  champ vide, dernier dosage de la substance en grisé ; pastilles des 3 derniers dosages
//           différents (rien si la substance n'en a jamais eu)
//   CINÉTIQUE  1.64 : la favorite de la substance est pré-remplie (sans étoile ici — l'étoile ne
//           se voit que dans la liste de sélection) ; grisée si aucune cinétique n'est associée
//   NOTE    toujours visible
// VALIDER plein + Fermer. Même fenêtre en modification (crayon) : VALIDER gris tant que rien n'a changé,
// pas de Supprimer (la corbeille reste dans la carte du jour).
import { useEffect, useMemo, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, Pressable, ScrollView, Keyboard,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '../theme';
import { useStore } from '../store';
import { formatDate, formatTime, startOfDay } from '../utils/dates';
import SubstanceIcon from './SubstanceIcon';
import { formatDosage } from './SubstancePicker';
import { resolveKinetic, canonKinetic } from '../utils/kinetics';
import { ROUTE_LABELS } from '../data/kinetics';
import { marquer, compter } from '../utils/perfLog';

const EMPTY = [];

function dayLabel(ts) {
  const today = startOfDay(Date.now());
  const d = startOfDay(ts);
  if (d === today) return "Aujourd'hui";
  const y = new Date(today); y.setDate(y.getDate() - 1); // (changements d'heure compris)
  if (d === y.getTime()) return 'Hier';
  return formatDate(ts);
}

export default function LogConsumptionModal({
  visible, mode = 'create', substance, initial, prefilledDate,
  onSubmit, onClose,
}) {
  compter('LogConsumptionModal');
  useEffect(() => { marquer(`wizard prise : ${visible ? 'ouverture' : 'fermeture'}`); }, [visible]);
  const [date, setDate] = useState(new Date());
  const [dosage, setDosage] = useState('');
  const [notes, setNotes] = useState('');
  const [kineticId, setKineticId] = useState(null);
  const [kinOpen, setKinOpen] = useState(false);
  const [kinY, setKinY] = useState(0);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const history = useStore((s) => (substance ? s.consumptionsBySubstance[substance.id] : null)) || EMPTY;
  const customKinetics = useStore((s) => s.customKinetics);
  const subKin = useStore((s) => (substance ? s.subKinetics[substance.id] : null));
  const kinIds = subKin?.ids || EMPTY;
  const kinFav = subKin?.fav || null;
  const kinLabel = (kid) => {
    const k = resolveKinetic(kid, customKinetics);
    if (!k) return null;
    return kid.startsWith('custom:') ? k.name : (ROUTE_LABELS[k.route] || k.route);
  };

  // 1.32 : à la fermeture, on libère le champ resté actif (sinon le 1er tap suivant ferme un clavier invisible)
  useEffect(() => { if (!visible) Keyboard.dismiss(); }, [visible]);

  useEffect(() => {
    if (!visible) return;
    setShowDatePicker(false); setShowTimePicker(false);
    if (initial) {
      setDate(new Date(initial.timestamp));
      setDosage(initial.dosage != null ? String(initial.dosage).replace('.', ',') : '');
      setNotes(initial.notes ?? '');
      // 1.64 : en modification, la cinétique enregistrée ; si elle a disparu, on ne force rien
      setKineticId(initial.kineticId ?? null);
      setKinOpen(false);
    } else if (prefilledDate) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const target = new Date(prefilledDate); target.setHours(0, 0, 0, 0);
      if (target.getTime() === today.getTime()) setDate(new Date());
      else { const d = new Date(prefilledDate); d.setHours(12, 0, 0, 0); setDate(d); }
      setDosage(''); setNotes(''); setKineticId(kinFav ?? kinIds[0] ?? null); setKinOpen(false);
    } else {
      setDate(new Date()); setDosage(''); setNotes(''); setKineticId(kinFav ?? kinIds[0] ?? null); setKinOpen(false);
    }
  }, [visible, initial, prefilledDate, mode]); // eslint-disable-line

  // Derniers dosages (hors prise en cours de modification) : le plus récent en grisé, 3 différents en pastilles
  const { lastDosage, chips } = useMemo(() => {
    const seen = []; let last = null;
    for (const c of history) {
      if (c.dosage == null || (initial && c.id === initial.id)) continue;
      if (last == null) last = c.dosage;
      if (!seen.includes(c.dosage)) seen.push(c.dosage);
      if (seen.length >= 3) break;
    }
    return { lastDosage: last, chips: seen };
  }, [history, initial]);

  const isEdit = mode === 'edit' && !!initial;
  const cleanedDosage = dosage.trim().replace(',', '.');
  const changed = !isEdit
    || Math.floor(date.getTime() / 60000) !== Math.floor(initial.timestamp / 60000)
    || cleanedDosage !== (initial.dosage != null ? String(initial.dosage) : '')
    || notes.trim() !== (initial.notes ?? '').trim()
    || (kineticId ?? null) !== (initial.kineticId ?? null);

  const clampNow = (d) => { const now = new Date(); return d.getTime() > now.getTime() ? now : d; };

  const handleDateChange = (e, selected) => {
    if (Platform.OS === 'android') setShowDatePicker(false);
    if (e?.type === 'dismissed' || !selected) return;
    const d = new Date(date);
    d.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    setDate(clampNow(d));
  };
  const handleTimeChange = (e, selected) => {
    if (Platform.OS === 'android') setShowTimePicker(false);
    if (e?.type === 'dismissed' || !selected) return;
    const d = new Date(date);
    d.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    setDate(clampNow(d));
  };

  const handleSubmit = () => {
    if (!changed) return;
    let dosageValue = null;
    if (cleanedDosage !== '') {
      const n = Number(cleanedDosage);
      if (Number.isFinite(n)) dosageValue = n;
    }
    onSubmit({ timestamp: date.getTime(), dosage: dosageValue, notes: notes.trim() || null, kineticId: canonKinetic(kineticId) ?? null });
  };

  const color = substance?.color || theme.colors.text;
  const currentNum = cleanedDosage === '' ? null : Number(cleanedDosage);

  // 1.101 : fermée, la modale ne construit rien. Tous les hooks sont au-dessus, l'ordre est
  // donc préservé ; animationType vaut "none", il n'y a aucune animation de sortie à perdre.
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.center}>
          <Pressable style={styles.card} onPress={() => setKinOpen(false)}>
            <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
              <View style={styles.titleRow}>
                {substance ? (
                  <View style={[styles.iconWrap, { borderColor: color }]}>
                    <SubstanceIcon iconId={substance.icon} size={18} color={color} />
                  </View>
                ) : null}
                <Text style={styles.title} numberOfLines={1}>{substance ? substance.name : 'Nouvelle prise'}</Text>
              </View>

              {/* QUAND : deux zones (date / heure) */}
              <View style={styles.row}>
                <Text style={styles.label}>Quand</Text>
                <View style={styles.whenWrap}>
                  <TouchableOpacity onPress={() => { Keyboard.dismiss(); setShowDatePicker(true); }} hitSlop={{ top: 12, bottom: 12, left: 8, right: 4 }}>
                    <View style={styles.zoneLine}><Text style={styles.zone}>{dayLabel(date.getTime())}</Text></View>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { Keyboard.dismiss(); setShowTimePicker(true); }} hitSlop={{ top: 12, bottom: 12, left: 4, right: 8 }}>
                    <View style={styles.zoneLine}><Text style={[styles.zone, styles.tabular]}>{formatTime(date.getTime())}</Text></View>
                  </TouchableOpacity>
                </View>
              </View>
              {showDatePicker && (
                <DateTimePicker value={date} mode="date" display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  maximumDate={new Date()} onChange={handleDateChange} />
              )}
              {showTimePicker && (
                <DateTimePicker value={date} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  is24Hour onChange={handleTimeChange} />
              )}

              {/* DOSAGE (+ pastilles) */}
              <View style={[styles.row, chips.length > 0 && styles.rowNoLine]}>
                <Text style={styles.label}>Dosage</Text>
                <TextInput
                  value={dosage}
                  onChangeText={setDosage}
                  placeholder={!isEdit && lastDosage != null ? formatDosage(lastDosage) : 'optionnel'}
                  placeholderTextColor={theme.colors.textFaint}
                  style={[styles.input, styles.tabular]}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  textAlign="right"
                />
              </View>
              {chips.length > 0 && (
                <View style={styles.chips}>
                  {chips.map((v) => {
                    const on = currentNum === v;
                    return (
                      <TouchableOpacity
                        key={String(v)}
                        style={[styles.chip, on && { borderColor: color }]}
                        onPress={() => setDosage(on ? '' : formatDosage(v))}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.chipText, on && { color: theme.colors.text }]}>{formatDosage(v)}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* CINÉTIQUE : favorite pré-remplie, grisée si la substance n'en a aucune.
                  1.73 : la liste s'ouvre en panneau flottant sous la ligne — en place elle
                  changeait la hauteur de la carte à chaque ouverture et à chaque choix. */}
              <View onLayout={(e) => setKinY(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
              <TouchableOpacity
                style={[styles.row, kinIds.length === 0 && styles.rowDashed]}
                onPress={() => { if (kinIds.length) { Keyboard.dismiss(); setKinOpen((v) => !v); } }}
                activeOpacity={kinIds.length ? 0.7 : 1}
              >
                <Text style={[styles.label, kinIds.length === 0 && styles.faint]}>Cinétique</Text>
                {kinIds.length === 0 ? (
                  <Text style={styles.soon}>aucune associée</Text>
                ) : (
                  <View style={styles.whenWrap}>
                    <View style={styles.zoneLine}>
                      <Text style={styles.zone}>{kinLabel(kineticId) || '(aucune)'}</Text>
                    </View>
                  </View>
                )}
              </TouchableOpacity>
              </View>

              {/* NOTE : toujours visible */}
              <View style={[styles.row, styles.rowNote]}>
                <Text style={[styles.label, styles.noteLabel]}>Note</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="contexte, ressenti, unité…"
                  placeholderTextColor={theme.colors.textFaint}
                  style={[styles.input, styles.noteInput]}
                  multiline
                />
              </View>

              <TouchableOpacity
                onPress={handleSubmit}
                disabled={!changed}
                style={[styles.ok, !changed && styles.okOff]}
                activeOpacity={0.85}
              >
                <Text style={[styles.okText, !changed && styles.okTextOff]}>VALIDER</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.close} hitSlop={{ top: 6, bottom: 10, left: 30, right: 30 }}>
                <Text style={styles.closeText}>Fermer</Text>
              </TouchableOpacity>

              {/* 1.74 : le panneau est le DERNIER enfant — sur Android la priorité du toucher suit
                  l'ordre de l'arbre, pas le zIndex : posé avant, il laissait passer les taps sur
                  le champ Note en dessous, qui ouvrait le clavier. */}
              {kinOpen && (
                <ScrollView
                  style={[styles.kinList, { top: kinY }]}
                  contentContainerStyle={styles.kinListIn}
                  keyboardShouldPersistTaps="handled"
                  bounces={false}
                >
                  {kinIds.map((kid) => {
                    const on = kineticId === kid;
                    return (
                      <TouchableOpacity
                        key={kid}
                        style={styles.kinItem}
                        onPress={() => { setKineticId(kid); setKinOpen(false); }}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons
                          name={kinFav === kid ? 'star' : 'star-outline'}
                          size={14}
                          color={kinFav === kid ? color : theme.colors.textFaint}
                        />
                        <Text style={[styles.kinTxt, on && { color: theme.colors.text }]} numberOfLines={1}>
                          {kinLabel(kid)}
                        </Text>
                        {on && <MaterialCommunityIcons name="check" size={14} color={color} />}
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    style={styles.kinItem}
                    onPress={() => { setKineticId(null); setKinOpen(false); }}
                    activeOpacity={0.7}
                  >
                    <View style={{ width: 14 }} />
                    <Text style={[styles.kinTxt, kineticId == null && { color: theme.colors.text }]}>(aucune)</Text>
                    {kineticId == null && <MaterialCommunityIcons name="check" size={14} color={color} />}
                  </TouchableOpacity>
                </ScrollView>
              )}

            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const ROW_H = 50;
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)' },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: theme.spacing.lg },
  card: {
    backgroundColor: theme.colors.surface, borderRadius: 6,
    paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md,
    borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border,
    maxHeight: '90%',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, marginBottom: theme.spacing.md },
  iconWrap: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, justifyContent: 'center', alignItems: 'center' },
  title: { flex: 1, color: theme.colors.text, fontSize: theme.font.sizes.lg, fontWeight: '300', letterSpacing: 1 },
  row: {
    minHeight: ROW_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border,
  },
  rowNoLine: { borderBottomWidth: 0 },
  rowDashed: { borderBottomColor: theme.colors.border },
  rowNote: { alignItems: 'flex-start', paddingTop: 15, paddingBottom: 6 },
  label: {
    color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '400',
    letterSpacing: 1.5, textTransform: 'uppercase',
  },
  noteLabel: { marginTop: 1 },
  faint: { color: theme.colors.textFaint },
  whenWrap: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  zoneLine: { borderBottomWidth: 1, borderBottomColor: theme.colors.textMuted, paddingBottom: 1 },
  zone: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', letterSpacing: 0.3 },
  tabular: { fontVariant: ['tabular-nums'] },
  input: {
    flex: 1, color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300',
    paddingVertical: 8, paddingHorizontal: 0, textAlign: 'right',
  },
  noteInput: { textAlign: 'right', paddingTop: 0, maxHeight: 96 },
  chips: {
    flexDirection: 'row', justifyContent: 'flex-end', gap: theme.spacing.sm, paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border,
  },
  chip: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4 },
  chipText: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', fontVariant: ['tabular-nums'] },
  soon: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', fontStyle: 'italic' },
  kinList: {
    // 1.77 : calé à droite sous la valeur, pas sur toute la largeur de la carte
    position: 'absolute', right: 0, minWidth: 150, maxWidth: '75%', maxHeight: 190,
    // 1.78 : le panneau se détachait mal — fond plus clair que la carte et bordure nette
    backgroundColor: '#242424', borderRadius: 6,
    borderWidth: 1, borderColor: '#3A3A3A',
    elevation: 16, shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 6 },
  },
  kinListIn: { paddingVertical: theme.spacing.sm, paddingRight: theme.spacing.sm },
  kinItem: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: 7, paddingLeft: theme.spacing.sm },
  kinTxt: { flex: 1, color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
  ok: { backgroundColor: theme.colors.text, borderRadius: 4, paddingVertical: 13, alignItems: 'center', marginTop: theme.spacing.lg },
  okOff: { backgroundColor: theme.colors.surfaceAlt },
  okText: { color: theme.colors.background, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1.5 },
  okTextOff: { color: theme.colors.textFaint },
  close: { alignSelf: 'center', paddingVertical: theme.spacing.sm, marginTop: theme.spacing.xs },
  closeText: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300', letterSpacing: 1 },
});
