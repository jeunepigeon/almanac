// Sources et avertissement des cinétiques (1.64).
// Texte neutre, jamais de tutoiement. Les durées affichées par l'application sont des ordres de
// grandeur : elles ne disent pas ce qui sera ressenti, et encore moins ce qui est sans danger.
import { Modal, View, Text, TouchableOpacity, StyleSheet, Pressable, ScrollView } from 'react-native';
import { theme } from '../theme';
import { BASE_KINETICS } from '../data/kinetics';

const nbEstimees = BASE_KINETICS.filter((k) => k.est).length;

export default function SourcesModal({ visible, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>Cinétiques · sources</Text>
          <ScrollView style={{ maxHeight: 460 }}>
            <Text style={styles.p}>
              Les courbes sont des ordres de grandeur, à titre d&apos;information. Elles ne sont ni
              un avis médical ni une mesure : le métabolisme varie beaucoup d&apos;une personne à
              l&apos;autre, selon le polymorphisme génétique, la tolérance, le contenu de
              l&apos;estomac, les autres produits présents et bien d&apos;autres facteurs.
            </Text>
            <Text style={styles.p}>
              Une courbe représente la cinétique, pas l&apos;effet ressenti. Elle ne dit pas à quel
              moment une prise est sans risque, et surtout pas à quel moment il serait possible de
              conduire, de travailler ou de reprendre une autre substance.
            </Text>

            <Text style={styles.h}>D&apos;où viennent les durées</Text>
            <Text style={styles.p}>
              Les {BASE_KINETICS.length} cinétiques livrées reprennent les durées publiées par
              PsychonautWiki et TripSit, complétées par la littérature pharmacologique et les notices
              de médicaments. {nbEstimees} d&apos;entre elles sont des estimations par classe, faute
              de données publiées : elles sont signalées « estimée ».
            </Text>
            <Text style={styles.p}>
              Une valeur qui paraît fausse peut être corrigée : la cinétique se duplique et se règle
              librement, et c&apos;est la version personnelle qui sert au tracé.
            </Text>

            <Text style={styles.h}>Prendre soin de soi</Text>
            <Text style={styles.p}>
              Cette application sert à voir clair, pas à se juger. Noter ses prises, c&apos;est déjà
              s&apos;occuper de sa santé, et les courbes n&apos;ont pas d&apos;autre but que de
              rendre visible ce qui est en cours.
            </Text>
            <Text style={styles.p}>
              Quelques repères qui aident sans rien exiger : s&apos;hydrater, manger et dormir
              comptent souvent plus que la quantité consommée ; les descentes et les lendemains se
              passent mieux entouré ; un mélange de plusieurs produits, et notamment un dépresseur
              avec un autre, est l&apos;un des rares risques vraiment majeurs.
            </Text>
            <Text style={styles.p}>
              Parler à un médecin, un pharmacien ou une association de réduction des risques reste
              possible à tout moment, y compris sans vouloir arrêter quoi que ce soit.
            </Text>

            <Text style={styles.h}>Hors ligne</Text>
            <Text style={styles.p}>
              Toutes ces données sont incluses dans l&apos;application. Rien n&apos;est envoyé ni
              consulté en ligne, ici comme ailleurs dans Almanac.
            </Text>
          </ScrollView>
          <View style={styles.actions}>
            <TouchableOpacity onPress={onClose}><Text style={styles.close}>Fermer</Text></TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.md },
  card: { width: '100%', maxWidth: 440, backgroundColor: theme.colors.surface, borderRadius: 14, padding: theme.spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  title: { color: theme.colors.text, fontSize: theme.font.sizes.lg, fontWeight: '300', marginBottom: theme.spacing.md },
  h: { color: theme.colors.text, fontSize: theme.font.sizes.md, fontWeight: '400', marginTop: theme.spacing.md, marginBottom: theme.spacing.xs },
  p: { color: theme.colors.textMuted, fontSize: theme.font.sizes.sm, fontWeight: '300', lineHeight: 19, marginBottom: theme.spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: theme.spacing.sm },
  close: { color: theme.colors.textMuted, fontSize: theme.font.sizes.md, fontWeight: '300' },
});
