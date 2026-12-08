// Modal custom centrée pour les messages d'info.
// Tout est centré : titre, message, bouton. Message peut être multi-lignes.
// 1.67 : le message défile quand il est long — les nouveautés d'une version débordaient et
// s'affichaient de travers sur les petits écrans.
import { Modal, View, Text, TouchableOpacity, StyleSheet, Pressable, ScrollView, Dimensions } from 'react-native';
import { theme } from '../theme';

export default function InfoModal({
  visible, title, message, buttonLabel = 'OK', onClose,
  icon = null,       // 'success' | 'error' | null  → petite icône centrée au-dessus du titre
  iconColor = null,
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {message ? (
            <ScrollView
              style={{ maxWidth: '100%', maxHeight: Dimensions.get('window').height * 0.55 }}
              contentContainerStyle={styles.scroll}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <Text style={styles.message}>{message}</Text>
            </ScrollView>
          ) : null}
          <TouchableOpacity onPress={onClose} style={styles.btn}>
            <Text style={styles.btnText}>{buttonLabel}</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  card: {
    backgroundColor: theme.colors.surface, borderRadius: 10,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    width: '100%', maxWidth: 420,
    borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border,
    alignItems: 'center',
  },
  title: {
    color: theme.colors.text, fontSize: theme.font.sizes.md,
    fontWeight: '600', textAlign: 'center',
    marginBottom: theme.spacing.md, // 1.29 : message centré entre titre et bouton
    letterSpacing: 0.3,
  },
  scroll: { paddingBottom: theme.spacing.sm }, // + 8 de padding du bouton = 16, comme au-dessus
  message: {
    color: theme.colors.textMuted, fontSize: theme.font.sizes.sm,
    fontWeight: '400', lineHeight: 22,
    textAlign: 'center',
  },
  btn: {
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: 6,
  },
  btnText: {
    color: theme.colors.text, fontSize: theme.font.sizes.md,
    fontWeight: '600', letterSpacing: 1,
  },
});
