// Cinétiques d'une substance (1.67).
//  - la liste accolée : étoile jaune tout à gauche (une seule favorite), « ⋯ » à droite,
//    « Ajouter une cinétique » en bas. La favorite remonte en tête à la réouverture, pas
//    sous le doigt : voir ordonner().
//  - la base : recherche en haut sur le nom et les alias, « Créer une cinétique perso », puis
//    les cinétiques livrées. On coche et décoche librement, rien n'est appliqué avant Valider,
//    ce qui permet de rattraper une déselection sans perdre l'ordre ni la favorite.
// Le voile qui ferme au clic en dehors est posé DERRIÈRE la carte, pas autour : enveloppé, il
// captait le glissement et les listes ne défilaient plus.
import { useEffect, useMemo, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, FlatList, Pressable,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { theme } from '../theme';
import { useStore } from '../store';
import { BASE_KINETICS, ROUTE_LABELS, SUBSTANCE_ALIAS } from '../data/kinetics';
import { resolveKinetic, dureeTotale } from '../utils/kinetics';
import { KineticSpark } from './KineticChart';
import KineticEditor, { dureeTxt } from './KineticEditor';
import ActionSheet from './ActionSheet';
import ConfirmModal from './ConfirmModal';
import haptics from '../utils/haptics';
import { marquer } from '../utils/perfLog';

const JAUNE = '#FEC107';   // l'étoile de la favorite est jaune, pas à la couleur de la substance
const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function libelle(kid, k) {
  if (!k) return 'Cinétique introuvable';
  if (kid.startsWith('custom:')) return k.name;
  return `${k.sub} · ${ROUTE_LABELS[k.route] || k.route}`;
}

// La favorite en tête, le reste dans l'ordre d'ajout. Figé à l'ouverture pour que poser une
// étoile ne fasse pas sauter la ligne sous le doigt.
function ordonner(ids, fav) {
  if (!fav || !ids.includes(fav)) return ids;
  return [fav, ...ids.filter((x) => x !== fav)];
}

export default function KineticsManager({ visible, substance, ouvrirBase = false, onClose }) {
  useEffect(() => { marquer(`gestion des cinétiques : ${visible ? 'ouverture' : 'fermeture'}`); }, [visible]);
  const subId = substance?.id;
  const color = substance?.color || theme.colors.text;
  const customKinetics = useStore((s) => s.customKinetics);
  const subKinetics = useStore((s) => s.subKinetics);
  const setKinetics = useStore((s) => s.setKinetics);
  const setFavKinetic = useStore((s) => s.setFavKinetic);
  const addCustomKinetic = useStore((s) => s.addCustomKinetic);
  const updateCustomKinetic = useStore((s) => s.updateCustomKinetic);
  const removeCustomKinetic = useStore((s) => s.removeCustomKinetic);
  const countUsing = useStore((s) => s.countUsing);

  const entry = subKinetics[subId] || { ids: [], fav: null };
  const [baseOpen, setBaseOpen] = useState(false);
  const [menu, setMenu] = useState(null);
  const [editor, setEditor] = useState(null);
  const [suppr, setSuppr] = useState(null);
  const [ordre, setOrdre] = useState([]);

  useEffect(() => {
    if (!visible) return;
    setOrdre(ordonner(entry.ids, entry.fav));
    if (ouvrirBase) setBaseOpen(true);
  }, [visible, ouvrirBase]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Les lignes affichées : l'ordre figé, complété par ce qui a été ajouté depuis
  const affichees = [
    ...ordre.filter((kid) => entry.ids.includes(kid)),
    ...entry.ids.filter((kid) => !ordre.includes(kid)),
  ].map((kid) => ({ kid, k: resolveKinetic(kid, customKinetics) }));

  const ouvrirEditeur = (mode, kid) => {
    const k = resolveKinetic(kid, customKinetics);
    if (!k) return;
    if (mode === 'dupliquer') {
      setEditor({ mode: 'create', titre: 'Dupliquer la cinétique', initial: { ...k, id: undefined, name: '' } });
    } else {
      setEditor({ mode: 'edit', kid, titre: 'Modifier la cinétique', initial: k });
    }
  };

  const enregistrer = (valeurs) => {
    if (editor?.mode === 'edit' && editor.kid?.startsWith('custom:')) {
      updateCustomKinetic(editor.kid.slice(7), valeurs);
    } else {
      const cree = addCustomKinetic(valeurs);
      setKinetics(subId, [...entry.ids, `custom:${cree.id}`]);
    }
    setEditor(null);
    haptics.success();
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View style={styles.card}>
            <Text style={styles.title}>Cinétiques</Text>
            <Text style={styles.intro} numberOfLines={1}>{substance?.name}</Text>

            <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
              {affichees.length === 0 ? (
                <Text style={styles.vide}>
                  Aucune cinétique pour cette substance. Une prise ne trace alors aucune courbe.
                </Text>
              ) : affichees.map(({ kid, k }) => (
                <View key={kid} style={styles.ligne}>
                  <TouchableOpacity
                    onPress={() => { haptics.light(); setFavKinetic(subId, kid); }}
                    hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}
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
                    hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}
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
            <TouchableOpacity onPress={onClose} style={styles.fermerBtn} activeOpacity={0.7}>
              <Text style={styles.fermer}>Fermer</Text>
            </TouchableOpacity>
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
        onValider={(ids) => { haptics.success(); setKinetics(subId, ids); setBaseOpen(false); }}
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
            // L'alcool s'élimine à vitesse constante : une perso ne sait pas reproduire ça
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
        message={suppr ? (suppr.used > 0
          ? `${suppr.label}\n${suppr.used} prises y renvoient et ne traceront plus de courbe.`
          : suppr.label) : ''}
        cancelLabel="Annuler"
        confirmLabel="Supprimer"
        destructive
        onCancel={() => setSuppr(null)}
        onConfirm={() => {
          if (suppr?.kid.startsWith('custom:')) removeCustomKinetic(suppr.kid.slice(7));
          else setKinetics(subId, entry.ids.filter((x) => x !== suppr.kid));
          const restantes = entry.ids.filter((x) => x !== suppr.kid).length;
          setSuppr(null);
          if (restantes === 0) onClose?.();
        }}
      />
    </>
  );
}

// ---- La base ----
function BaseKinetics({ visible, color, dejaLa = [], customKinetics = [], onValider, onCreer, onClose }) {
  const [q, setQ] = useState('');
  const [choix, setChoix] = useState(dejaLa);

  useEffect(() => { if (visible) { setChoix(dejaLa); setQ(''); } }, [visible]);  // eslint-disable-line

  const data = useMemo(() => {
    const perso = customKinetics.map((k) => ({
      kid: `custom:${k.id}`, k, label: k.name, cles: [norm(k.name)],
    }));
    const base = BASE_KINETICS.map((k) => ({
      kid: `base:${k.id}`, k, label: `${k.sub} · ${ROUTE_LABELS[k.route] || k.route}`,
      // on cherche sur le nom de la substance et ses autres noms, jamais sur la voie :
      // taper « tra » doit donner Tramadol, pas toutes les intraveineuses
      cles: [norm(k.sub), ...(SUBSTANCE_ALIAS[k.sub] || []).map(norm)],
    }));
    const tout = [...perso, ...base];
    const t = norm(q).trim();
    if (!t) return tout;
    // Une frappe très courte ne cherche qu'en début de mot : « k » doit donner Kétamine et
    // Kratom, pas les sept substances qui contiennent un k quelque part.
    const court = t.length <= 2;
    const garde = (e) => e.cles.some((c) => (court ? c.startsWith(t) : c.includes(t)));
    // Rang : exact, puis le nom qui commence par la frappe, puis un autre nom, puis le reste.
    // Sans ça « tra » remontait Trankimazin avant Tramadol.
    const rang = (e) => {
      if (e.cles.some((c) => c === t)) return 0;
      if (e.cles[0].startsWith(t)) return 1;
      if (e.cles.some((c) => c.startsWith(t))) return 2;
      return 3;
    };
    return tout.filter(garde).sort((a, b) => rang(a) - rang(b));
  }, [q, customKinetics]);

  const bascule = (kid) => {
    haptics.light();
    setChoix((c) => (c.includes(kid) ? c.filter((x) => x !== kid) : [...c, kid]));
  };
  const change = choix.length !== dejaLa.length || choix.some((x) => !dejaLa.includes(x));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.rechercheBox}>
            <MaterialCommunityIcons name="magnify" size={18} color={theme.colors.textMuted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Rechercher une substance"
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

          <TouchableOpacity style={styles.creer} onPress={onCreer} activeOpacity={0.8}>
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
              const pris = choix.includes(item.kid);
              return (
                <TouchableOpacity style={styles.ligne} onPress={() => bascule(item.kid)} activeOpacity={0.6}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nom} numberOfLines={1}>{item.label}</Text>
                    <Text style={styles.detail}>
                      {`${dureeTxt(item.k.d + item.k.m + item.k.p + item.k.s)} d'effets`}
                      {item.k.est ? ' · estimée' : ''}
                    </Text>
                  </View>
                  <KineticSpark k={item.k} color={theme.colors.text} />
                  <MaterialCommunityIcons
                    name={pris ? 'check' : 'plus'}
                    size={20}
                    color={pris ? color : theme.colors.textMuted}
                    style={styles.pts}
                  />
                </TouchableOpacity>
              );
            }}
          />

          <TouchableOpacity
            style={[styles.primary, !change && styles.primaryOff]}
            onPress={() => (change ? onValider(choix) : onClose())}
            activeOpacity={0.8}
          >
            <Text style={[styles.primaryText, !change && styles.primaryTextOff]}>
              {change ? 'Valider' : 'Fermer'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onClose}
            style={styles.fermerBtn}
            activeOpacity={change ? 0.7 : 1}
            disabled={!change}
          >
            <Text style={[styles.fermer, !change && { opacity: 0 }]}>Annuler</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.md },
  card: { width: '100%', maxWidth: 440, backgroundColor: theme.colors.surface, borderRadius: 10, padding: theme.spacing.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '600', textAlign: 'center', letterSpacing: 0.3 },
  intro: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', textAlign: 'center', marginBottom: theme.spacing.md },
  vide: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 18, paddingVertical: theme.spacing.md },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
  etoile: { paddingRight: 2 },
  pts: { paddingLeft: 2 },
  nom: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300' },
  detail: { color: theme.colors.textFaint, fontSize: theme.font.sizes.xs, fontWeight: '300', marginTop: 1 },
  // Hauteur fixe : la fenêtre ne doit pas se rétrécir quand la recherche filtre
  baseListe: { height: 400, marginTop: theme.spacing.md },
  rechercheBox: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border, marginBottom: theme.spacing.md },
  recherche: { flex: 1, color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '300', paddingVertical: theme.spacing.sm },
  creer: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.spacing.sm, backgroundColor: theme.colors.text, borderRadius: 8, paddingVertical: 12 },
  primary: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.text, borderRadius: 8, paddingVertical: 12, marginTop: theme.spacing.lg },
  primaryOff: { backgroundColor: theme.colors.surfaceAlt },
  primaryTextOff: { color: theme.colors.text },
  primaryText: { color: theme.colors.background, fontSize: theme.font.sizes.md, fontWeight: '500', letterSpacing: 1, textTransform: 'uppercase' },
  fermerBtn: { alignSelf: 'center', paddingTop: theme.spacing.md, paddingHorizontal: theme.spacing.lg },
  fermer: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
});
