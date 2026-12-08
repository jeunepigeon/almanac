// Onglet « Cinétique » d'une substance, « Cinétiques » sur Global (1.67).
// L'échelle de temps en haut, le graphe, puis les prises de la période — c'est elles qui
// occupent le bas, plutôt que du vide. Un « i » discret en haut à droite pour l'avertissement.
// Sans aucune cinétique associée : ni échelle ni liste, le message au milieu et le bouton en bas.
// Sur Global, uniquement les courbes cumulées : les cinétiques s'ajoutent depuis une substance.
import { useMemo, useState, useEffect} from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '../theme';
import { useStore } from '../store';
import KineticChart from './KineticChart';
import KineticsManager from './KineticsManager';
import SourcesModal from './SourcesModal';
import { resolveKinetic, FENETRES, dureeTotale } from '../utils/kinetics';
import { ROUTE_LABELS } from '../data/kinetics';
import PriseRow from './PriseRow';
import ConfirmModal from './ConfirmModal';
import haptics from '../utils/haptics';
import { formatDateTime } from '../utils/dates';
import { marquer, chrono } from '../utils/perfLog';

const H_MS = 3600000;

export default function KineticsPage({ mode = 'substance', substance = null, onOuvrirSubstance, onModifier, onSupprimer }) {
  const customKinetics = useStore((s) => s.customKinetics);
  const subKinetics = useStore((s) => s.subKinetics);
  const substances = useStore((s) => s.substances);
  const allConsumptions = useStore((s) => s.allConsumptions);
  const consumptionsBySub = useStore((s) => s.consumptionsBySubstance);

  const [fenetreH, setFenetreH] = useState(24);
  useEffect(() => { marquer(`cinétique : fenêtre ${fenetreH} h`); }, [fenetreH]);
  const [listeOpen, setListeOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [directBase, setDirectBase] = useState(false);
  const [aSupprimer, setASupprimer] = useState(null);

  const parId = useMemo(() => {
    const m = {};
    for (const s of substances) m[s.id] = s;
    return m;
  }, [substances]);

  // Une prise enregistrée sans cinétique reprend la favorite de sa substance : la cinétique
  // suit la prise, donc l'historique se trace aussi.
  const prises = useMemo(() => chrono('cinétique : prises de la fenêtre', () => {
    const brut = mode === 'substance' ? (consumptionsBySub[substance?.id] || []) : allConsumptions;
    const now = Date.now();
    const debut = now - (fenetreH * H_MS * 3) / 4;
    const out = [];
    for (const c of brut) {
      // 1.73 : plus de repli sur la favorite — « aucune » au log était ignoré, et les prises
      // d'avant les cinétiques se voyaient attribuer une courbe qu'on n'avait jamais choisie
      const kid = c.kineticId || null;
      const k = resolveKinetic(kid, customKinetics);
      // sans cinétique, pas de courbe — mais la prise reste dans la liste, sinon elle disparaîtrait
      if (c.timestamp + (k ? dureeTotale(k) * 60000 : 0) < debut) continue;
      if (c.timestamp > now + (fenetreH * H_MS) / 4) continue;
      out.push({
        c,
        substanceId: c.substanceId,
        // 1.72 : le groupe décide de la courbe — une par substance au global
        gid: mode === 'substance' ? '*' : c.substanceId,
        timestamp: c.timestamp,
        k,
        color: mode === 'substance' ? substance?.color : parId[c.substanceId]?.color,
        nom: mode === 'substance' ? null : (parId[c.substanceId]?.name || ''),
      });
    }
    return out.sort((a, b) => b.timestamp - a.timestamp);
  }), [mode, substance, consumptionsBySub, allConsumptions, customKinetics, subKinetics, fenetreH, parId]);

  const nbAccolees = mode === 'substance'
    ? (subKinetics[substance?.id]?.ids.length || 0)
    : substances.reduce((n, s) => n + (subKinetics[s.id]?.ids.length || 0), 0);
  const aucune = nbAccolees === 0;
  const color = mode === 'substance' ? (substance?.color || theme.colors.text) : theme.colors.text;

  return (
    <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
      <View style={styles.haut}>
        {!aucune && (
          <View style={styles.fenetres}>
            {FENETRES.map((f) => (
              <TouchableOpacity
                key={f.h}
                onPress={() => setFenetreH(f.h)}
                style={[styles.fen, fenetreH === f.h && { backgroundColor: theme.colors.text, borderColor: theme.colors.text }]}
                activeOpacity={0.7}
              >
                <Text style={[styles.fenTxt, fenetreH === f.h && styles.fenTxtOn]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <TouchableOpacity
          onPress={() => setSourcesOpen(true)}
          style={styles.info}
          hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
        >
          <MaterialCommunityIcons name="information-outline" size={16} color={theme.colors.textFaint} />
        </TouchableOpacity>
      </View>

      {aucune ? (
        <>
          <View style={styles.zoneVide}>
            <Text style={styles.videTxt}>
              {mode === 'substance'
                ? 'Aucune cinétique associée.\nUne prise ne trace une courbe qu’avec une cinétique.'
                : 'Aucune cinétique associée.\nLes cinétiques s’ajoutent depuis une substance.'}
            </Text>
          </View>
          {mode === 'substance' && (
            <TouchableOpacity
              style={styles.primary}
              onPress={() => { setDirectBase(true); setListeOpen(true); }}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryText}>Ajouter une cinétique</Text>
            </TouchableOpacity>
          )}
        </>
      ) : (
        <>
          {/* 1.70 : période vide — le message se pose sur la zone du graphe, pas dessous */}
          <View>
            <KineticChart prises={prises} fenetreH={fenetreH} color={color} />
            {prises.length === 0 && (
              <View pointerEvents="none" style={styles.videGraphe}>
                <Text style={styles.aide}>
                  Aucune prise sur cette période.{'\n'}
                  Ce n’est pas une erreur, il n’y a simplement rien à tracer.
                </Text>
              </View>
            )}
          </View>

          {prises.length > 0 && <Text style={styles.sect}>Prises sur la période</Text>}
          {prises.map((p, i) => (
            <PriseRow
              key={`${p.timestamp}-${i}`}
              timestamp={p.timestamp}
              color={p.color}
              nom={p.nom}
              voie={p.k ? (ROUTE_LABELS[p.k.route] || p.k.name || null) : null}
              dosage={p.c?.dosage}
              notes={p.c?.notes}
              droite="date"
              onPress={mode === 'substance' ? undefined : () => onOuvrirSubstance?.(p.substanceId)}
              onEdit={() => onModifier?.(p.c)}
              onDelete={() => setASupprimer(p)}
            />
          ))}

          {mode === 'substance' && (
            <TouchableOpacity style={styles.ligne} onPress={() => setListeOpen(true)} activeOpacity={0.7}>
              <Text style={styles.ligneTxt}>Cinétiques</Text>
              <View style={styles.ligneDroite}>
                <Text style={styles.ligneVal}>{nbAccolees}</Text>
                <MaterialCommunityIcons name="chevron-right" size={20} color={theme.colors.textMuted} />
              </View>
            </TouchableOpacity>
          )}
        </>
      )}

      <KineticsManager
        visible={listeOpen}
        substance={substance}
        ouvrirBase={directBase}
        onClose={() => { setListeOpen(false); setDirectBase(false); }}
      />
      <SourcesModal visible={sourcesOpen} onClose={() => setSourcesOpen(false)} />
      <ConfirmModal
        visible={!!aSupprimer}
        title="Supprimer cette prise ?"
        message={aSupprimer
          ? `${aSupprimer.nom || substance?.name || ''} · ${formatDateTime(aSupprimer.timestamp)}\nLa prise sera supprimée définitivement.`
          : ''}
        cancelLabel="Annuler"
        confirmLabel="Supprimer"
        destructive
        onCancel={() => setASupprimer(null)}
        onConfirm={async () => {
          const p = aSupprimer;
          setASupprimer(null);
          if (p) { haptics.success(); await onSupprimer?.(p.c); }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl * 2 },
  haut: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm, minHeight: 26 },
  info: { paddingTop: 4, paddingLeft: 2 },
  fenetres: { flex: 1, flexDirection: 'row', gap: 5, marginBottom: theme.spacing.sm },
  fen: { flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  fenTxt: { color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '300' },
  fenTxtOn: { color: theme.colors.background, fontWeight: '500' },
  zoneVide: { minHeight: 220, alignItems: 'center', justifyContent: 'center', paddingHorizontal: theme.spacing.lg },
  videTxt: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 19, textAlign: 'center' },
  sect: { color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '400', letterSpacing: 0.5, textTransform: 'uppercase', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border, paddingTop: theme.spacing.md, marginTop: theme.spacing.md },
  aide: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 18, textAlign: 'center' },
  videGraphe: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: theme.spacing.lg },
  ligne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: theme.spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border, marginTop: theme.spacing.md },
  ligneTxt: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', flex: 1 },
  ligneDroite: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
  ligneVal: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
  primary: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.text, borderRadius: 8, paddingVertical: 12, marginTop: theme.spacing.md },
  primaryText: { color: theme.colors.background, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
});
