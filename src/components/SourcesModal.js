// Avertissement et sources des cinétiques, ouvert par le « i » du graphe.
// Trois paragraphes séparés par une ligne vide exacte (marge = interligne) : en 1.68 la police 10
// avec un interligne 17 et une marge 16 donnait un espace qui ne valait ni une ligne ni rien.
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { theme } from '../theme';

export default function SourcesModal({ visible, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.titre}>Cinétiques</Text>

          <Text style={styles.p}>
            Ces courbes sont à titre d&apos;information seulement. Elles représentent la cinétique,
            pas l&apos;effet ressenti,{'\n'}
            et ne prédisent en rien si une prise est sans risque.
          </Text>
          <Text style={styles.p}>
            Sources : PsychonautWiki, TripSit, littérature pharmacologique.
          </Text>
          <Text style={styles.pFin}>
            Almanac est un outil de réduction des risques. Prenez soin de vous.
          </Text>

          <TouchableOpacity onPress={onClose} style={styles.btn} activeOpacity={0.7}>
            <Text style={styles.fermer}>Fermer</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const LIGNE = 19;

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
  card: { width: '100%', maxWidth: 400, backgroundColor: theme.colors.surface, borderRadius: 10, padding: theme.spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  titre: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '600', letterSpacing: 0.3, marginBottom: theme.spacing.md },
  p: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: LIGNE, marginBottom: LIGNE },
  pFin: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: LIGNE },
  btn: { alignSelf: 'flex-end', paddingTop: theme.spacing.lg, paddingBottom: 2, paddingLeft: theme.spacing.lg },
  fermer: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1 },
});
