// 1.72 : la ligne de prise, une seule pour toute l'app — Recherche (substance et global)
// et Cinétique (substance et global). Avant, trois implémentations divergeaient.
// Charte 1.108 : point de couleur, nom (au global), voie, dosage, puis à droite la date jj/mm,
// le compteur abrégé, et le crayon et la poubelle.
// Seule l'heure est sortie de la ligne : avec la date ET le compteur affichés tous les deux,
// garder l'heure EN PLUS du dosage poussait la poubelle hors de l'écran. Le dosage, lui, tient.
// 1.72 reste vrai : une seule ligne pour toute l'app — Recherche et Cinétique, substance et
// global —, donc toute modification ici vaut pour les quatre listes.
import { memo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../theme';
import { compter } from '../utils/perfLog';
import LiveCounter from './LiveCounter';
import haptics from '../utils/haptics';

const deuxChiffres = (n) => String(n).padStart(2, '0');
export const dateCourte = (ts) => {
  const d = new Date(ts);
  return `${deuxChiffres(d.getDate())}/${deuxChiffres(d.getMonth() + 1)}`;
};

function PriseRow({
  timestamp,
  color,
  nom = null,        // affiché au global seulement : dans une substance c'est redondant
  voie = null,       // c'est elle qui détermine la courbe, donc elle est partout
  dosage = null,
  notes = null,
  onPress,
  onEdit,
  onDelete,
}) {
  compter('PriseRow');
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && onPress && styles.rowPressed]}
    >
      <View style={[styles.bullet, { backgroundColor: color || theme.colors.textFaint }]} />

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

      <Text style={styles.date}>{dateCourte(timestamp)}</Text>
      <LiveCounter timestamp={timestamp} court style={styles.compteur} numberOfLines={1} />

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

// 1.79 : memo — dans une liste de 1778 prises, une ligne qui change ne doit pas entraîner le
// re-rendu de toutes les autres. La comparaison ignore volontairement les trois callbacks : les
// parents les recréent à chaque rendu, donc les comparer ferait échouer le memo à tous les coups.
// Elles ne font que relayer la prise au parent, leur identité ne porte aucune information.
export default memo(PriseRow, (a, b) => (
  a.timestamp === b.timestamp
  && a.color === b.color
  && a.nom === b.nom
  && a.voie === b.voie
  && a.dosage === b.dosage
  && a.notes === b.notes
  && !a.onPress === !b.onPress
  && !a.onEdit === !b.onEdit
  && !a.onDelete === !b.onDelete
));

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
  milieu: { flex: 1, gap: 2 },
  ligne1: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nom: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', flexShrink: 1 },
  voie: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', flexShrink: 1 },
  dose: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
  notes: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontStyle: 'italic', fontWeight: '300' },
  // 1.107 : date et compteur côte à côte à droite, tous les deux en petit (le compteur était
  // en gras et en taille pleine quand il était seul).
  compteur: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', fontVariant: ['tabular-nums'] },
  date: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', fontVariant: ['tabular-nums'] },
  outil: { paddingHorizontal: 2 },
});
