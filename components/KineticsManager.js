// Cinétiques d'une substance (1.64).
//  - la liste des cinétiques accolées : étoile tout à gauche (une seule favorite), « ⋯ » à droite,
//    « Ajouter une cinétique » toujours en bas, le même bouton que la liste soit vide ou non ;
//  - la base : recherche tout en haut, « Créer une cinétique perso », puis les cinétiques livrées
//    avec un aperçu de courbe et un « + » dans la couleur de la substance. Un appui sur « + »
//    accole et referme : rien à valider.
// Les fenêtres filles sont posées à côté de celle-ci, jamais dedans : sur Android, une fenêtre
// imbriquée dans une autre s'affiche mal. Et pas de Pressable autour de la carte : il captait le
// glissement et la liste ne défilait pas. On ferme par le bouton et par le retour Android.
import { useEffect, useMemo, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, FlatList,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '../theme';
import { useStore } from '../store';
import { BASE_KINETICS, ROUTE_LABELS } from '../data/kinetics';
import { resolveKinetic, dureeTotale } from '../utils/kinetics';
import { KineticSpark } from './KineticChart';
import KineticEditor, { dureeTxt } from './KineticEditor';
import ActionSheet from './ActionSheet';
import ConfirmModal from './ConfirmModal';
import haptics from '../utils/haptics';

const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const JAUNE = '#FEC107';   // l'étoile de la favorite est jaune, pas à la couleur de la substance

// Libellé d'une cinétique accolée : nom perso, ou « Substance · Voie » pour une cinétique de base
function libelle(kid, k) {
  if (!k) return 'Cinétique introuvable';
  if (kid.startsWith('custom:')) return k.name;
  return `${k.sub} · ${ROUTE_LABELS[k.route] || k.route}`;
}

export default function KineticsManager({ visible, substance, ouvrirBase = false, onClose }) {
  const subId = substance?.id;
  const color = substance?.color || theme.colors.text;
  const customKinetics = useStore((s) => s.customKinetics);
  const subKinetics = useStore((s) => s.subKinetics);
  const attachKinetic = useStore((s) => s.attachKinetic);
  const detachKinetic = useStore((s) => s.detachKinetic);
  const setFavKinetic = useStore((s) => s.setFavKinetic);
  const addCustomKinetic = useStore((s) => s.addCustomKinetic);
  const updateCustomKinetic = useStore((s) => s.updateCustomKinetic);
  const removeCustomKinetic = useStore((s) => s.removeCustomKinetic);
  const countUsing = useStore((s) => s.countUsing);

  const entry = subKinetics[subId] || { ids: [], fav: null };
  const [baseOpen, setBaseOpen] = useState(false);
  // Depuis l'onglet vide, on saute la liste et on arrive directement sur la base
  useEffect(() => { if (visible && ouvrirBase) setBaseOpen(true); }, [visible, ouvrirBase]);
  const [menu, setMenu] = useState(null);      // kid dont le menu ⋯ est ouvert
  const [editor, setEditor] = useState(null);  // { mode, kid, initial, titre }
  const [suppr, setSuppr] = useState(null);    // { kid, label, used }

  const accolees = entry.ids.map((kid) => ({ kid, k: resolveKinetic(kid, customKinetics) }));

  const ouvrirEditeur = (mode, kid) => {
    const k = resolveKinetic(kid, customKinetics);
    if (!k) return;
    if (mode === 'dupliquer') {
      // Duplication d'une cinétique de base ou perso : on repart de ses valeurs, nom à donner
      setEditor({
        mode: 'create',
        titre: 'Dupliquer la cinétique',
        initial: { ...k, id: undefined, name: '', from: kid },
      });
    } else {
      setEditor({ mode: 'edit', kid, titre: 'Modifier la cinétique', initial: k });
    }
  };

  const enregistrer = (valeurs) => {
    if (editor?.mode === 'edit' && editor.kid?.startsWith('custom:')) {
      updateCustomKinetic(editor.kid.slice(7), valeurs);
    } else {
      const cree = addCustomKinetic(valeurs);
      attachKinetic(subId, `custom:${cree.id}`);
    }
    setEditor(null);
    haptics.success();
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.title}>Cinétiques</Text>
            <Text style={styles.intro} numberOfLines={1}>{substance?.name}</Text>

            <ScrollView style={{ maxHeight: 400 }} keyboardShouldPersistTaps="handled">
              {accolees.length === 0 ? (
                <Text style={styles.vide}>
                  Aucune cinétique pour cette substance. Une prise ne trace alors aucune courbe.
                </Text>
              ) : accolees.map(({ kid, k }) => (
                <View key={kid} style={styles.ligne}>
                  <TouchableOpacity
                    onPress={() => { haptics.light(); setFavKinetic(subId, kid); }}
                    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                    style={styles.etoile}
                  >
                    <MaterialCommunityIcons
                      name={entry.fav === kid ? 'star' : 'star-outline'}
                      size={18}
                      color={entry.fav === kid ? JAUNE : theme.colors.textFaint}
                    />
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nom} numberOfLines={1}>{libelle(kid, k)}</Text>
                    {!!k && (
                      <Text style={styles.detail}>
                        {`${dureeTxt(k.d + k.m + k.p + k.s)} d'effets · ${dureeTxt(dureeTotale(k))} au total`}
                      </Text>
                    )}
                  </View>
                  <KineticSpark k={k} color={color} />
                  <TouchableOpacity
                    onPress={() => setMenu(kid)}
                    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                    style={styles.pts}
                  >
                    <MaterialCommunityIcons name="dots-horizontal" size={20} color={theme.colors.textMuted} />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity style={styles.primary} onPress={() => setBaseOpen(true)} activeOpacity={0.8}>
              <Text style={styles.primaryText}>Ajouter une cinétique</Text>
            </TouchableOpacity>

            <View style={styles.actions}>
              <TouchableOpacity onPress={onClose}><Text style={styles.cancel}>Fermer</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <BaseKinetics
        visible={visible && baseOpen}
        color={color}
        dejaLa={entry.ids}
        customKinetics={customKinetics}
        onCreer={() => {
          setBaseOpen(false);
          setTimeout(() => setEditor({ mode: 'create', titre: 'Créer une cinétique', initial: {} }), 120);
        }}
        onChoisir={(kid) => { haptics.light(); attachKinetic(subId, kid); setBaseOpen(false); }}
        onClose={() => setBaseOpen(false)}
      />

      <ActionSheet
        visible={visible && !!menu}
        title={menu ? libelle(menu, resolveKinetic(menu, customKinetics)) : ''}
        items={[
          {
            id: 'dup',
            label: 'Dupliquer',
            icon: 'content-copy',
            // L'alcool s'élimine à vitesse constante, pas par demi-vie : une cinétique perso ne
            // sait pas reproduire ça, donc l'entrée reste visible mais inerte.
            disabled: resolveKinetic(menu, customKinetics)?.elim === 'lin',
            reason: 'Élimination constante, non reproductible',
            onPress: () => ouvrirEditeur('dupliquer', menu),
          },
          ...(menu?.startsWith('custom:')
            ? [{ id: 'mod', label: 'Modifier', icon: 'pencil', onPress: () => ouvrirEditeur('edit', menu) }]
            : []),
          {
            id: 'sup',
            label: 'Supprimer',
            icon: 'trash-can-outline',
            destructive: true,
            onPress: () => setSuppr({
              kid: menu,
              label: libelle(menu, resolveKinetic(menu, customKinetics)),
              used: countUsing(menu),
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
        message={suppr ? (
          suppr.kid.startsWith('custom:')
            ? `${suppr.label}\n${suppr.used > 0
              ? `${suppr.used} prises y renvoient : elles seront conservées mais ne tracent plus de courbe.`
              : 'La cinétique sera supprimée de toutes les substances.'}`
            : `${suppr.label}\nElle est retirée de cette substance et reste disponible dans la base.`
        ) : ''}
        cancelLabel="Annuler"
        confirmLabel="Supprimer"
        destructive
        onCancel={() => setSuppr(null)}
        onConfirm={() => {
          if (suppr?.kid.startsWith('custom:')) removeCustomKinetic(suppr.kid.slice(7));
          else detachKinetic(subId, suppr.kid);
          // Plus rien d'accolé : la liste n'a plus de raison d'être, on revient à l'onglet
          const restantes = entry.ids.filter((x) => x !== suppr.kid).length;
          setSuppr(null);
          if (restantes === 0) onClose?.();
        }}
      />
    </>
  );
}

// ---- La base : recherche en haut, création, puis les cinétiques livrées ----
function BaseKinetics({ visible, color, dejaLa = [], customKinetics = [], onChoisir, onCreer, onClose }) {
  const [q, setQ] = useState('');

  const data = useMemo(() => {
    // Les perso créées pour d'autres substances sont réutilisables : elles arrivent en tête
    const perso = customKinetics.map((k) => ({ kid: `custom:${k.id}`, k, label: k.name, cle: k.name }));
    const base = BASE_KINETICS.map((k) => ({
      kid: `base:${k.id}`, k, label: `${k.sub} · ${ROUTE_LABELS[k.route] || k.route}`, cle: k.sub,
    }));
    const tout = [...perso, ...base];
    const t = norm(q).trim();
    if (!t) return tout;
    return tout.filter((e) => norm(e.cle).includes(t));
  }, [q, customKinetics]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.rechercheBox}>
            <MaterialCommunityIcons name="magnify" size={18} color={theme.colors.textMuted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Rechercher"
              placeholderTextColor={theme.colors.textFaint}
              style={styles.recherche}
              autoCorrect={false}
            />
            {!!q && (
              <TouchableOpacity onPress={() => setQ('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <MaterialCommunityIcons name="close" size={16} color={theme.colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity style={styles.primary} onPress={onCreer} activeOpacity={0.8}>
            <MaterialCommunityIcons name="plus" size={16} color={theme.colors.background} />
            <Text style={styles.primaryText}>Créer une cinétique perso</Text>
          </TouchableOpacity>

          <FlatList
            style={styles.baseListe}
            data={data}
            keyExtractor={(e) => e.kid}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={14}
            windowSize={8}
            ListEmptyComponent={<Text style={styles.vide}>Aucun résultat</Text>}
            renderItem={({ item }) => {
              const dedans = dejaLa.includes(item.kid);
              return (
                <View style={styles.ligne}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nom} numberOfLines={1}>{item.label}</Text>
                    <Text style={styles.detail}>
                      {`${dureeTxt(item.k.d + item.k.m + item.k.p + item.k.s)} d'effets`}
                      {item.k.est ? ' · estimée' : ''}
                    </Text>
                  </View>
                  <KineticSpark k={item.k} color={dedans ? theme.colors.textFaint : theme.colors.text} />
                  <TouchableOpacity
                    onPress={() => !dedans && onChoisir(item.kid)}
                    disabled={dedans}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={styles.pts}
                  >
                    <MaterialCommunityIcons
                      name={dedans ? 'check' : 'plus'}
                      size={20}
                      color={dedans ? theme.colors.textFaint : theme.colors.text}
                    />
                  </TouchableOpacity>
                </View>
              );
            }}
          />

          <View style={styles.actions}>
            <TouchableOpacity onPress={onClose}><Text style={styles.cancel}>Fermer</Text></TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.md },
  card: { width: '100%', maxWidth: 440, backgroundColor: theme.colors.surface, borderRadius: 14, padding: theme.spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.lg, fontWeight: '300' },
  intro: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', marginBottom: theme.spacing.md },
  vide: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 18, paddingVertical: theme.spacing.md },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  etoile: { paddingRight: 2 },
  pts: { paddingLeft: 2 },
  nom: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300' },
  detail: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', marginTop: 1 },
  primary: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: theme.spacing.sm, backgroundColor: theme.colors.text, borderRadius: 8,
    paddingVertical: 12, marginTop: theme.spacing.md,
  },
  primaryText: { color: theme.colors.background, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
  // Hauteur fixe : la fenêtre ne doit pas se rétrécir quand la recherche filtre
  baseListe: { height: 420 },
  rechercheBox: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border, marginBottom: theme.spacing.sm },
  recherche: { flex: 1, color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', paddingVertical: theme.spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: theme.spacing.sm },
  cancel: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
});
