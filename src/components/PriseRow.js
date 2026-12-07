// 1.72 : la ligne de prise, une seule pour toute l'app — Recherche (substance et global)
// et Cinétique (substance et global). Avant, trois implémentations divergeaient.
// Charte retenue : point de couleur, heure, nom (au global), voie, dose, puis à droite
// soit le compteur abrégé soit la date, et le crayon et la poubelle à la place du chevron.
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../theme';
import { formatTime } from '../utils/dates';
import LiveCounter from './LiveCounter';
import haptics from '../utils/haptics';

const deuxChiffres = (n) => String(n).padStart(2, '0');
export const dateCourte = (ts) => {
  const d = new Date(ts);
  return `${deuxChiffres(d.getDate())}/${deuxChiffres(d.getMonth() + 1)}`;
};

export default function PriseRow({
  timestamp,
  color,
  nom = null,        // affiché au global seulement : dans une substance c'est redondant
  voie = null,       // c'est elle qui détermine la courbe, donc elle est partout
  dosage = null,
  notes = null,
  droite = 'compteur', // 'compteur' (Recherche) | 'date' (Cinétique)
  onPress,
  onEdit,
  onDelete,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && onPress && styles.rowPressed]}
    >
      <View style={[styles.bullet, { backgroundColor: color || theme.colors.textFaint }]} />
      <Text style={styles.heure}>{formatTime(timestamp)}</Text>

      <View style={styles.milieu}>
        <View style={styles.ligne1}>
          {!!nom && <Text style={styles.nom} numberOfLines={1}>{nom}</Text>}
          {!!voie && <Text style={styles.voie} numberOfLines={1}>{voie}</Text>}
          {dosage != null && dosage !== '' && (
            <Text style={styles.dose}>
              {Number(dosage).toLocaleString('fr-FR', { maximumFractionDigits: 3 })}
            </Text>
          )}
        </View>
        {!!notes && <Text style={styles.notes} numberOfLines={2}>{notes}</Text>}
      </View>

      {droite === 'date'
        ? <Text style={styles.date}>{dateCourte(timestamp)}</Text>
        : <LiveCounter timestamp={timestamp} court style={styles.compteur} numberOfLines={1} />}

      {!!onEdit && (
        <Pressable
          onPress={() => { haptics.light(); onEdit(); }}
          hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
          style={styles.outil}
        >
          <MaterialCommunityIcons name="pencil-outline" size={20} color={theme.colors.textMuted} />
        </Pressable>
      )}
      {!!onDelete && (
        <Pressable
          onPress={() => { haptics.light(); onDelete(); }}
          hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
          style={styles.outil}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={20} color={theme.colors.danger} />
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  rowPressed: { backgroundColor: theme.colors.surface },
  bullet: { width: 8, height: 8, borderRadius: 4 },
  heure: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', fontVariant: ['tabular-nums'] },
  milieu: { flex: 1, gap: 2 },
  ligne1: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nom: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', flexShrink: 1 },
  voie: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', flexShrink: 1 },
  dose: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
  notes: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontStyle: 'italic', fontWeight: '300' },
  compteur: { color: theme.colors.text, fontSize: theme.font.sizes.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  date: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', fontVariant: ['tabular-nums'] },
  outil: { paddingHorizontal: 2 },
});
