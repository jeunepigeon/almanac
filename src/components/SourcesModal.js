// Avertissement et sources des cinétiques (1.69), ouvert par le « i » du graphe.
// Trois temps séparés par des filets : ce que la courbe n'est pas, d'où viennent les chiffres,
// et la phrase de fin. Les blocs précédents se suivaient avec des espaces inégaux.
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { theme } from '../theme';

export default function SourcesModal({ visible, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Cinétiques</Text>

          <Text style={styles.p}>
            Ces courbes sont à titre d&apos;information seulement. Elles représentent la cinétique,
            pas l&apos;effet ressenti, et ne disent pas à quel moment une prise est sans risque.
          </Text>

          <View style={styles.filet} />

          <Text style={styles.lab}>Sources</Text>
          <Text style={styles.src}>PsychonautWiki, TripSit, la littérature et les notices.</Text>

          <View style={styles.filet} />

          <Text style={styles.fin}>
            Almanac est un outil de réduction des risques.{'\n'}Prenez soin de vous.
          </Text>

          <TouchableOpacity onPress={onClose} style={styles.btn} activeOpacity={0.7}>
            <Text style={styles.close}>Fermer</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
  card: { width: '100%', maxWidth: 400, backgroundColor: theme.colors.surface, borderRadius: 10, padding: theme.spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '600', textAlign: 'center', letterSpacing: 0.3, marginBottom: theme.spacing.md },
  p: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 20 },
  filet: { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border, marginVertical: theme.spacing.md },
  lab: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '400', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 3 },
  src: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 20 },
  fin: { color: theme.colors.text, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 20, textAlign: 'center' },
  btn: { alignSelf: 'stretch', alignItems: 'center', paddingTop: theme.spacing.lg, paddingBottom: 2 },
  close: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1 },
});
