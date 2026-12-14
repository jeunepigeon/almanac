import { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Keyboard,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '../theme';
import { ICONS, DEFAULT_ICON_ID } from '../icons';
import SubstanceIcon from './SubstanceIcon';

// Modal réutilisable :
// - mode "create" : formulaire complet, callback onSubmit({ name, color, icon })
// - mode "edit"   : pré-rempli, callback onSubmit({ name, color, icon })
// - mode "rename" : seulement le champ nom
// - mode "color"  : seulement la palette
// - mode "icon"   : seulement la grille d'icônes
//
// Le parent décide du mode via la prop `mode`.
// On affiche tous les champs en mode create/edit, juste un en mode partiel.
export default function SubstanceFormModal({
  visible,
  mode = 'create',
  initial,
  onSubmit,
  onClose,
}) {
  const [name, setName] = useState('');
  const [colorIndex, setColorIndex] = useState(0);
  const [iconId, setIconId] = useState(DEFAULT_ICON_ID);
  // 1.65 : la grille fait 40 icônes vectorielles. Les monter en même temps que la fenêtre
  // retardait son apparition d'un bon moment ; on affiche la carte d'abord, la grille juste après.
  const [grillePrete, setGrillePrete] = useState(false);
  // 1.107 : la case faisait 12.5 % de large pour 8 par ligne. 8 × 12.5 % = 100 %, mais l'arrondi
  // au pixel près fait dépasser d'une fraction et la 8e case passe à la ligne : 5 lignes de 7 et
  // une ligne bancale de 5. On mesure la largeur réelle de la grille et on pose une largeur en
  // pixels entiers, ce qui tient quel que soit l'écran.
  const [grilleW, setGrilleW] = useState(0);
  const nameRef = useRef(null);

  // 1.33 : « Renommer » / création → curseur dans le champ ET clavier ouvert.
  // Android : un focus donné avant que la fenêtre de la Modal ait la main place le curseur sans
  // ouvrir le clavier (et un 2e focus ne fait plus rien puisque le champ l'a déjà). Donc : pas
  // d'autoFocus ; focus quand la Modal signale qu'elle est affichée (onShow), puis vérification :
  // si le clavier n'est toujours pas là, on relâche le champ et on le reprend.
  const wantsFocus = mode === 'create' || mode === 'rename';
  const focusTimersRef = useRef([]);
  const clearFocusTimers = () => { focusTimersRef.current.forEach(clearTimeout); focusTimersRef.current = []; };
  const focusName = () => {
    if (!wantsFocus) return;
    clearFocusTimers();
    focusTimersRef.current.push(setTimeout(() => nameRef.current?.focus(), 120));
    focusTimersRef.current.push(setTimeout(() => {
      if (Keyboard.isVisible?.()) return;
      nameRef.current?.blur();
      focusTimersRef.current.push(setTimeout(() => nameRef.current?.focus(), 60));
    }, 480));
  };
  useEffect(() => {
    if (!visible) { clearFocusTimers(); Keyboard.dismiss(); }
    return undefined;
  }, [visible]);
  useEffect(() => clearFocusTimers, []);

  // Réinitialise le formulaire à chaque ouverture
  useEffect(() => {
    if (visible) {
      if (initial) {
        setName(initial.name ?? '');
        const ci = theme.substanceColors.indexOf(initial.color);
        setColorIndex(ci >= 0 ? ci : 0);
        setIconId(initial.icon ?? DEFAULT_ICON_ID);
      } else {
        setName('');
        setColorIndex(0);
        setIconId(DEFAULT_ICON_ID); // création : le point, en tête de liste et présélectionné (1.25)
      }
      setGrillePrete(false);
    }
  }, [visible, initial]);

  const showName = mode === 'create' || mode === 'edit' || mode === 'rename';
  const showColor = mode === 'create' || mode === 'edit' || mode === 'color';
  const showIcon = mode === 'create' || mode === 'edit' || mode === 'icon';
  // « Changer l'icône » seul : grande grille 5×8 (icônes 30). Création / modification : grille 8×5 (icônes 18).
  const bigGrid = mode === 'icon';

  const titles = {
    create: 'Nouvelle substance',
    edit: 'Modifier',
    rename: 'Renommer',
    color: 'Changer la couleur',
    icon: "Changer l'icône",
  };

  const submitLabels = {
    create: 'Créer',
    edit: 'Enregistrer',
    rename: 'Enregistrer',
    color: 'Enregistrer',
    icon: 'Enregistrer',
  };

  // 1.44 : en modification, le bouton reste gris tant que rien n'a changé
  const changed = mode === 'create' || !initial
    || (showName && name.trim() !== (initial.name || ''))
    || (showColor && colorIndex !== Math.max(0, theme.substanceColors.indexOf(initial.color)))
    || (showIcon && iconId !== (initial.icon ?? DEFAULT_ICON_ID));
  const canSubmit = (!showName || name.trim().length > 0) && changed;

  const handleSubmit = () => {
    if (!canSubmit) return;
    const payload = {};
    if (showName) payload.name = name.trim();
    if (showColor) payload.color = theme.substanceColors[colorIndex];
    if (showIcon) payload.icon = iconId;
    onSubmit(payload);
  };

  const selectedColor = theme.substanceColors[colorIndex];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onShow={() => {
        focusName();
        // laisse la fenêtre s'afficher, puis monte la grille
        requestAnimationFrame(() => setGrillePrete(true));
      }}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.center}
        >
          <Pressable style={styles.card} onPress={() => {}}>
            <Text style={styles.title}>{titles[mode]}</Text>

            <ScrollView style={styles.formScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {showName && (
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Nom"
                maxLength={20} // 1.27 : nom limité à 20 caractères
                placeholderTextColor={theme.colors.textFaint}
                ref={nameRef}
                style={styles.input}
                returnKeyType="done"
              />
            )}

            {showColor && (
              <>
                <Text style={styles.fieldLabel}>Couleur</Text>
                <View style={styles.colorRow}>
                  {theme.substanceColors.map((c, i) => (
                    <View key={c + i} style={styles.colorCell}>
                      <TouchableOpacity
                        onPress={() => setColorIndex(i)}
                        style={[
                          styles.colorDot,
                          { backgroundColor: c },
                          colorIndex === i && styles.colorDotSelected,
                        ]}
                      />
                    </View>
                  ))}
                </View>
              </>
            )}

            {showIcon && (
              <>
                <Text style={styles.fieldLabel}>Icône</Text>
                <View
                  onLayout={(e) => {
                    const w = Math.floor(e.nativeEvent.layout.width);
                    setGrilleW((p) => (p === w ? p : w));
                  }}
                  style={[
                    styles.iconGridStatic,
                    { aspectRatio: (bigGrid ? 5 : 8) / Math.ceil(ICONS.length / (bigGrid ? 5 : 8)) },
                  ]}
                >
                  {grillePrete && grilleW > 0 && ICONS.map((entry) => {
                    const selected = entry.id === iconId;
                    return (
                      <View
                        key={entry.id}
                        style={[
                          styles.iconCell,
                          bigGrid && styles.iconCellBig,
                          // 1.107 : largeur en pixels entiers, plus en pourcentage
                          { width: Math.floor(grilleW / (bigGrid ? 5 : 8)) },
                        ]}
                      >
                        <TouchableOpacity
                          onPress={() => setIconId(entry.id)}
                          style={[
                            styles.iconCellInner,
                            bigGrid && styles.iconCellInnerBig,
                            selected && {
                              borderColor: selectedColor,
                              backgroundColor: theme.colors.surfaceAlt,
                            },
                          ]}
                        >
                          <SubstanceIcon
                            iconId={entry.id}
                            size={bigGrid ? 30 : 26}
                            color={selected ? selectedColor : theme.colors.textMuted}
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              </>
            )}

            </ScrollView>

            <View style={styles.actions}>
              <TouchableOpacity onPress={onClose} style={styles.actionBtn}>
                <Text style={styles.actionMuted}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSubmit}
                style={styles.actionBtn}
                disabled={!canSubmit}
              >
                <Text
                  style={[
                    styles.actionPrimary,
                    !canSubmit && styles.actionDisabled,
                  ]}
                >
                  {submitLabels[mode]}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 4,
    padding: theme.spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    maxHeight: '85%',
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.font.sizes.lg,
    fontWeight: '300',
    letterSpacing: 1,
    marginBottom: theme.spacing.lg,
  },
  input: {
    color: theme.colors.text,
    fontSize: theme.font.sizes.md,
    fontWeight: '300',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  fieldLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.font.sizes.sm,
    fontWeight: '400',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: theme.spacing.sm,
  },
  // Grille couleurs 2×6 : chaque pastille prend 1/6 de la largeur (centrée dans sa case)
  // écart vertical identique à l'écart horizontal
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: theme.spacing.lg,
    justifyContent: 'center',
  },
  colorCell: {
    width: '16.666%', // 100/6
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorDotSelected: {
    borderColor: theme.colors.text,
  },
  // Grille icônes 8×5 : chaque cellule prend 1/8 de la largeur, carrée.
  // Pas de gap (sinon flex-wrap casse en 7 par ligne), le padding interne de iconCellInner fait l'espacement.
  iconGridStatic: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: theme.spacing.lg,
    justifyContent: 'flex-start',
  },
  iconCell: {
    width: '12.5%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    // 1.108 : cases jointives, l'icône remplit la case (18 → 26)
    padding: 1,
  },
  // Grille 5×8 (« Changer l'icône ») : cases 1/5, plus aérées
  iconCellBig: { width: '20%', padding: 5 },
  // « Changer l'icône » garde ses cadres ; la grille de création n'en a plus (1.108)
  iconCellInnerBig: { borderRadius: 8, borderColor: theme.colors.border },
  formScroll: { flexGrow: 0, flexShrink: 1 },
  iconCellInner: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 4,
    // 1.108 : plus de cadre autour de chaque icône — la bordure reste, transparente, pour que la
    // case ne change pas de taille quand la sélection lui en donne une colorée.
    borderWidth: 1,
    borderColor: 'transparent',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing.lg,
    marginTop: theme.spacing.sm,
  },
  actionBtn: {
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  actionMuted: {
    color: theme.colors.textMuted,
    fontSize: theme.font.sizes.md,
    fontWeight: '300',
    letterSpacing: 1,
  },
  actionPrimary: {
    color: theme.colors.text,
    fontSize: theme.font.sizes.md,
    fontWeight: '400',
    letterSpacing: 1,
  },
  actionDisabled: {
    color: theme.colors.textFaint,
  },
});
