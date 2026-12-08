// « Mes cinétiques » (1.65) — le gestionnaire des cinétiques personnalisées, depuis les réglages.
// Il liste les perso avec leur courbe, permet d'en créer, de les modifier et de les supprimer.
// Il ne les accole à aucune substance : ça se fait depuis l'onglet Cinétique d'une substance.
import { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '../theme';
import { useStore } from '../store';
import { KineticSpark } from './KineticChart';
import KineticEditor, { dureeTxt } from './KineticEditor';
import ActionSheet from './ActionSheet';
import ConfirmModal from './ConfirmModal';
import haptics from '../utils/haptics';

export default function MyKineticsModal({ visible, onClose }) {
  const customKinetics = useStore((s) => s.customKinetics);
  const subKinetics = useStore((s) => s.subKinetics);
  const addCustomKinetic = useStore((s) => s.addCustomKinetic);
  const updateCustomKinetic = useStore((s) => s.updateCustomKinetic);
  const removeCustomKinetic = useStore((s) => s.removeCustomKinetic);
  const countUsing = useStore((s) => s.countUsing);

  const [menu, setMenu] = useState(null);      // id de la perso dont le menu est ouvert
  const [editor, setEditor] = useState(null);  // { mode, id, initial, titre }
  const [suppr, setSuppr] = useState(null);

  const nbSubs = (id) => Object.values(subKinetics)
    .filter((e) => e?.ids?.includes(`custom:${id}`)).length;

  const enregistrer = (valeurs) => {
    if (editor?.mode === 'edit') updateCustomKinetic(editor.id, valeurs);
    else addCustomKinetic(valeurs);
    setEditor(null);
    haptics.success();
  };

  const courante = menu ? customKinetics.find((k) => k.id === menu) : null;

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.title}>Mes cinétiques</Text>

            <ScrollView style={{ maxHeight: 380 }}>
              {customKinetics.length === 0 ? (
                <Text style={styles.vide}>
                  Aucune cinétique personnalisée. Dupliquer une cinétique incluse depuis une
                  substance, ou en créer une ici, permet d&apos;ajuster les durées.
                </Text>
              ) : customKinetics.map((k) => {
                const n = nbSubs(k.id);
                return (
                  <View key={k.id} style={styles.ligne}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.nom} numberOfLines={1}>{k.name}</Text>
                      <Text style={styles.detail}>
                        {`${dureeTxt(k.d + k.m + k.p + k.s)} d'effets`}
                        {n > 0 ? ` · ${n} substances` : ' · non utilisée'}
                      </Text>
                    </View>
                    <KineticSpark k={k} color={theme.colors.text} />
                    <TouchableOpacity
                      onPress={() => setMenu(k.id)}
                      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                      style={styles.pts}
                    >
                      <MaterialCommunityIcons name="dots-horizontal" size={20} color={theme.colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={styles.primary}
              onPress={() => setEditor({ mode: 'create', titre: 'Créer une cinétique', initial: {} })}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="plus" size={16} color={theme.colors.background} />
              <Text style={styles.primaryText}>Créer une cinétique</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={onClose} style={styles.btn}>
              <Text style={styles.close}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ActionSheet
        visible={visible && !!menu}
        title={courante?.name || ''}
        items={[
          {
            id: 'mod',
            label: 'Modifier',
            icon: 'pencil',
            onPress: () => setEditor({ mode: 'edit', id: menu, titre: 'Modifier la cinétique', initial: courante }),
          },
          {
            id: 'sup',
            label: 'Supprimer',
            icon: 'trash-can-outline',
            destructive: true,
            onPress: () => setSuppr({
              id: menu,
              name: courante?.name || '',
              used: countUsing(`custom:${menu}`),
              subs: nbSubs(menu),
            }),
          },
        ]}
        onClose={() => setMenu(null)}
      />

      {visible && !!editor && (
        <KineticEditor
          visible
          titre={editor.titre}
          initial={editor.initial}
          onConfirm={enregistrer}
          onCancel={() => setEditor(null)}
        />
      )}

      <ConfirmModal
        visible={visible && !!suppr}
        title="Supprimer cette cinétique ?"
        message={suppr ? `${suppr.name}\n${
          suppr.subs > 0
            ? `Elle est associée à ${suppr.subs} substances et sera retirée de toutes.`
            : 'Elle n’est associée à aucune substance.'
        }${suppr.used > 0 ? ` ${suppr.used} prises y renvoient : elles seront conservées mais ne tracent plus de courbe.` : ''}` : ''}
        cancelLabel="Annuler"
        confirmLabel="Supprimer"
        destructive
        onCancel={() => setSuppr(null)}
        onConfirm={() => { removeCustomKinetic(suppr.id); setSuppr(null); }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
  card: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 10, padding: theme.spacing.lg, maxHeight: '100%', borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '600', textAlign: 'center', marginBottom: theme.spacing.md, letterSpacing: 0.3 },
  vide: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 18, paddingVertical: theme.spacing.sm },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  nom: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300' },
  detail: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', marginTop: 1 },
  pts: { paddingLeft: 2 },
  primary: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: theme.spacing.sm, backgroundColor: theme.colors.text, borderRadius: 8,
    paddingVertical: 12, marginTop: theme.spacing.md,
  },
  primaryText: { color: theme.colors.background, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
  btn: { alignSelf: 'center', paddingTop: theme.spacing.md, paddingHorizontal: theme.spacing.lg },
  close: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
});
