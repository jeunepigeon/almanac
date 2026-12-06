// Avertissement et sources des cinétiques (1.65), ouvert par le « i » du graphe.
// Court exprès : trois phrases qui tiennent sans défilement.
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
          <Text style={styles.p}>
            Sources : PsychonautWiki, TripSit, la littérature et les notices.
          </Text>
          <Text style={styles.p}>
            Almanac est un outil de réduction des risques. Prenez soin de vous.
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.btn}>
            <Text style={styles.close}>Fermer</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
  card: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 10, padding: theme.spacing.lg + 2, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '600', textAlign: 'center', marginBottom: theme.spacing.md, letterSpacing: 0.3 },
  p: { color: theme.colors.textMuted, fontSize: theme.font.sizes.xs, fontWeight: '300', lineHeight: 17, marginBottom: theme.spacing.md },
  btn: { alignSelf: 'flex-end', paddingTop: theme.spacing.xs, paddingHorizontal: theme.spacing.sm },
  close: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300' },
});
