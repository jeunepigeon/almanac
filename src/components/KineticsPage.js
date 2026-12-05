// Onglet « Cinétique » d'une substance, « Cinétiques » sur Global (1.65).
// La courbe, un « i » discret en haut à droite pour l'avertissement et les sources, le choix de la
// fenêtre, puis l'accès aux cinétiques. Sans aucune cinétique associée, ni échelle de temps ni
// ligne à chevron : juste le message et, sur une substance, le bouton pour en ajouter une.
// Sur Global toutes les substances sont sur le même axe.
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

  // On ne garde que ce qui peut encore apparaître dans la fenêtre : une prise sans cinétique ne
  // trace rien, le graphe n'est pas rétroactif.
  const prises = useMemo(() => {
    const brut = mode === 'substance' ? (consumptionsBySub[substance?.id] || []) : allConsumptions;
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
        k,
        color: mode === 'substance' ? substance?.color : couleurPar[c.substanceId],
      });
    }
    return out;
  }, [mode, substance, consumptionsBySub, allConsumptions, customKinetics, fenetreH, couleurPar]);

  const nbAccolees = mode === 'substance'
    ? (subKinetics[substance?.id]?.ids.length || 0)
    : substances.reduce((n, s) => n + (subKinetics[s.id]?.ids.length || 0), 0);
  const aucune = nbAccolees === 0;

  const color = mode === 'substance' ? (substance?.color || theme.colors.text) : theme.colors.text;

  return (
    <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
      <View style={styles.graphWrap}>
        {!aucune && <KineticChart prises={prises} fenetreH={fenetreH} color={color} />}
        <TouchableOpacity
          onPress={() => setSourcesOpen(true)}
          style={styles.info}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <MaterialCommunityIcons name="information-outline" size={16} color={theme.colors.textFaint} />
        </TouchableOpacity>
      </View>

      {aucune ? (
        <Text style={styles.aide}>
          {mode === 'substance'
            ? 'Aucune cinétique associée. Une prise ne trace une courbe qu’avec une cinétique.'
            : 'Aucune cinétique associée. Les cinétiques s’ajoutent depuis une substance.'}
        </Text>
      ) : (
        <>
          {prises.length === 0 && (
            <Text style={styles.aide}>Aucune prise sur la période.</Text>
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
        </>
      )}

      {mode === 'substance' ? (
        aucune ? null : (
          <TouchableOpacity style={styles.ligne} onPress={() => setListeOpen(true)} activeOpacity={0.7}>
            <Text style={styles.ligneTxt}>Cinétiques</Text>
            <View style={styles.ligneDroite}>
              <Text style={styles.ligneVal}>{nbAccolees}</Text>
              <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.textMuted} />
            </View>
          </TouchableOpacity>
        )
      ) : (
        // Sur Global, une ligne par substance mène à ses cinétiques
        substances.map((s) => (
          <TouchableOpacity
            key={s.id}
            style={styles.ligne}
            onPress={() => { setSubChoisie(s); setListeOpen(true); }}
            activeOpacity={0.7}
          >
            <Text style={styles.ligneTxt} numberOfLines={1}>{s.name}</Text>
            <View style={styles.ligneDroite}>
              <Text style={[
                styles.ligneVal,
                { color: subKinetics[s.id]?.ids.length ? theme.colors.text : theme.colors.textFaint },
              ]}
              >
                {subKinetics[s.id]?.ids.length || 0}
              </Text>
              <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.textMuted} />
            </View>
          </TouchableOpacity>
        ))
      )}

      {mode === 'substance' && aucune && (
        <TouchableOpacity style={styles.primary} onPress={() => setListeOpen(true)} activeOpacity={0.8}>
          <Text style={styles.primaryText}>Ajouter une cinétique</Text>
        </TouchableOpacity>
      )}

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
  graphWrap: { position: 'relative' },
  info: { position: 'absolute', top: -2, right: -2, padding: 2 },
  aide: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 18, marginTop: theme.spacing.sm },
  fenetres: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.md, marginBottom: theme.spacing.sm },
  fen: { paddingHorizontal: theme.spacing.sm, paddingVertical: 5, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  fenTxt: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
  ligne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: theme.spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border },
  ligneTxt: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', flex: 1 },
  ligneDroite: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  ligneVal: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
  primary: {
    alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.colors.text, borderRadius: 8, paddingVertical: 12, marginTop: theme.spacing.md,
  },
  primaryText: { color: theme.colors.background, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
});
