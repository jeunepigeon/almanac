// 4e onglet « Cinétique » (1.64) — pour une substance ou pour Global.
// La courbe, le choix de la fenêtre, puis une ligne qui ouvre les cinétiques accolées.
// Sur Global, toutes les substances sont sur le même axe : l'alcool, dont la dose de référence est
// un verre, y monte donc très haut par rapport au reste.
import { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '../theme';
import { useStore } from '../store';
import KineticChart from './KineticChart';
import KineticsManager from './KineticsManager';
import SourcesModal from './SourcesModal';
import { resolveKinetic, FENETRES, dureeTotale } from '../utils/kinetics';

const H_MS = 3600000;

export default function KineticsPage({ mode = 'substance', substance = null }) {
  const customKinetics = useStore((s) => s.customKinetics);
  const subKinetics = useStore((s) => s.subKinetics);
  const substances = useStore((s) => s.substances);
  const allConsumptions = useStore((s) => s.allConsumptions);
  const consumptionsBySub = useStore((s) => s.consumptionsBySubstance);

  const [fenetreH, setFenetreH] = useState(24);
  const [listeOpen, setListeOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [subChoisie, setSubChoisie] = useState(null);

  const couleurPar = useMemo(() => {
    const m = {};
    for (const s of substances) m[s.id] = s.color;
    return m;
  }, [substances]);

  // On ne garde que ce qui peut encore apparaître dans la fenêtre : la courbe la plus longue
  // du jeu borne la remontée dans le passé.
  const prises = useMemo(() => {
    const brut = mode === 'substance'
      ? (consumptionsBySub[substance?.id] || [])
      : allConsumptions;
    const now = Date.now();
    const debut = now - (fenetreH * H_MS * 3) / 4;
    const out = [];
    for (const c of brut) {
      const k = resolveKinetic(c.kineticId, customKinetics);
      if (!k) continue;
      if (c.timestamp + dureeTotale(k) * 60000 < debut) continue;
      if (c.timestamp > now + (fenetreH * H_MS) / 4) continue;
      out.push({
        timestamp: c.timestamp,
        dosage: c.dosage != null ? parseFloat(c.dosage) : null,
        k,
        color: mode === 'substance' ? substance?.color : couleurPar[c.substanceId],
      });
    }
    return out;
  }, [mode, substance, consumptionsBySub, allConsumptions, customKinetics, fenetreH, couleurPar]);

  const nbAccolees = mode === 'substance'
    ? (subKinetics[substance?.id]?.ids.length || 0)
    : substances.reduce((n, s) => n + (subKinetics[s.id]?.ids.length || 0), 0);

  const color = mode === 'substance' ? (substance?.color || theme.colors.text) : theme.colors.text;

  return (
    <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
      <KineticChart prises={prises} fenetreH={fenetreH} color={color} />

      {prises.length === 0 && (
        <Text style={styles.aide}>
          {nbAccolees === 0
            ? 'Aucune cinétique n’est associée. Une prise ne trace une courbe qu’avec une cinétique.'
            : 'Aucune prise sur la période.'}
        </Text>
      )}

      <View style={styles.fenetres}>
        {FENETRES.map((f) => (
          <TouchableOpacity
            key={f.h}
            onPress={() => setFenetreH(f.h)}
            style={[styles.fen, fenetreH === f.h && { borderColor: color }]}
            activeOpacity={0.7}
          >
            <Text style={[styles.fenTxt, fenetreH === f.h && { color: theme.colors.text }]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {mode === 'substance' ? (
        <TouchableOpacity style={styles.ligne} onPress={() => setListeOpen(true)} activeOpacity={0.7}>
          <Text style={styles.ligneTxt}>Cinétiques</Text>
          <View style={styles.ligneDroite}>
            <Text style={styles.ligneVal}>{nbAccolees}</Text>
            <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.textMuted} />
          </View>
        </TouchableOpacity>
      ) : (
        // Sur Global, la ligne mène aux cinétiques d'une substance : on choisit laquelle
        substances.map((s) => (
          <TouchableOpacity
            key={s.id}
            style={styles.ligne}
            onPress={() => { setSubChoisie(s); setListeOpen(true); }}
            activeOpacity={0.7}
          >
            <Text style={styles.ligneTxt} numberOfLines={1}>{s.name}</Text>
            <View style={styles.ligneDroite}>
              <Text style={[styles.ligneVal, { color: subKinetics[s.id]?.ids.length ? theme.colors.text : theme.colors.textFaint }]}>
                {subKinetics[s.id]?.ids.length || 0}
              </Text>
              <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.textMuted} />
            </View>
          </TouchableOpacity>
        ))
      )}

      <TouchableOpacity style={styles.ligne} onPress={() => setSourcesOpen(true)} activeOpacity={0.7}>
        <Text style={styles.ligneTxt}>Sources et avertissement</Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.textMuted} />
      </TouchableOpacity>

      <Text style={styles.disclaimer}>
        Ordres de grandeur à titre d&apos;information. La courbe représente la cinétique, pas
        l&apos;effet ressenti, et ne dit pas à quel moment une prise est sans risque.
      </Text>

      <KineticsManager
        visible={listeOpen}
        substance={mode === 'substance' ? substance : subChoisie}
        onClose={() => { setListeOpen(false); setSubChoisie(null); }}
      />
      <SourcesModal visible={sourcesOpen} onClose={() => setSourcesOpen(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl * 2 },
  aide: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 18, marginTop: theme.spacing.sm },
  fenetres: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.md, marginBottom: theme.spacing.sm },
  fen: { paddingHorizontal: theme.spacing.sm, paddingVertical: 5, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  fenTxt: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
  ligne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: theme.spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border },
  ligneTxt: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', flex: 1 },
  ligneDroite: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  ligneVal: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
  disclaimer: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', lineHeight: 15, marginTop: theme.spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border, paddingTop: theme.spacing.md },
});
