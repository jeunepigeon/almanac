// 1.104 : pendant le stress test, l'app se pilote toute seule. Ce voile avale les touches —
// un tap de l'utilisateur au milieu de la séquence fausserait la mesure et, pire, rendrait
// l'enregistrement incomparable aux autres, ce qui est toute la raison d'être de ce test.
// Une simple vue, pas une fenêtre native : les modales natives nous ont déjà coûté assez cher.
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useStore } from '../store';
import { theme } from '../theme';

export default function StressOverlay() {
  const actif = useStore((s) => s.stressEnCours);
  if (!actif) return null;
  return (
    <View style={styles.voile}>
      <View style={styles.boite}>
        <ActivityIndicator size="small" color={theme.colors.danger} />
        <Text style={styles.txt}>Stress test en cours</Text>
        <Text style={styles.sous}>Ne touche pas l&apos;écran · environ 15 s</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  voile: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center',
    zIndex: 9998, elevation: 9998,
  },
  boite: {
    backgroundColor: '#161616', borderRadius: 10, paddingVertical: 18, paddingHorizontal: 24,
    alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: theme.colors.danger,
  },
  txt: { color: theme.colors.danger, fontSize: theme.font.sizes.md, fontWeight: '600', letterSpacing: 0.5 },
  sous: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300' },
});
