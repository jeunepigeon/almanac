// 1.80 : compteur de performance, activable dans Paramètres › Debug.
// 1.81 : dépouillé — le nombre et la courbe, rien d'autre. Et posé dans sa propre fenêtre
// (Modal transparent) pour passer devant les écrans ordinaires au lieu de rester dessous.
//
// Ce qu'il mesure : requestAnimationFrame est cadencé par le fil JavaScript, celui où tournent
// nos composants, nos mémos et le calcul des courbes. Un creux ici est donc toujours un vrai
// ralentissement de notre code. L'inverse n'est pas vrai : un à-coup venant du fil natif
// (mise en page Android, décodage d'image) n'y apparaît pas.
import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as perfLog from '../utils/perfLog';
import Svg, { Polyline } from 'react-native-svg';
import { useStore } from '../store';

const PAS_MS = 500;
const FENETRE_S = 30;
const N = (FENETRE_S * 1000) / PAS_MS;
const L = 92;
const H = 22;
const PLAFOND = 60;

export default function PerfOverlay() {
  const actif = useStore((s) => s.perfOverlay);
  const [serie, setSerie] = useState(() => []);
  const [fps, setFps] = useState(0);
  const [enreg, setEnreg] = useState(perfLog.enregistrementEnCours());
  const frames = useRef(0);
  const raf = useRef(null);

  // 1.88 : l'enregistrement se pilote ici, à côté du compteur — dans les paramètres il fallait
  // quitter l'écran qu'on voulait justement mesurer.
  useEffect(() => perfLog.abonner(setEnreg), []);

  useEffect(() => {
    if (!actif) { setSerie([]); setFps(0); return undefined; }
    let vivant = true;
    let depart = Date.now();
    frames.current = 0;

    const boucle = () => {
      if (!vivant) return;
      frames.current += 1;
      raf.current = requestAnimationFrame(boucle);
    };
    raf.current = requestAnimationFrame(boucle);

    const horloge = setInterval(() => {
      const maintenant = Date.now();
      const ecoule = maintenant - depart;
      const v = ecoule > 0 ? Math.min(PLAFOND, Math.round((frames.current * 1000) / ecoule)) : 0;
      frames.current = 0;
      depart = maintenant;
      setFps(v);
      setSerie((prev) => {
        const suite = prev.length >= N ? prev.slice(prev.length - N + 1) : prev.slice();
        suite.push(v);
        return suite;
      });
    }, PAS_MS);

    return () => {
      vivant = false;
      clearInterval(horloge);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [actif]);

  if (!actif) return null;

  // calé à droite : le présent au bord droit, le passé qui défile vers la gauche
  const points = serie.map((v, i) => {
    const x = L - (serie.length - 1 - i) * (L / (N - 1));
    const y = H - (Math.max(0, Math.min(PLAFOND, v)) / PLAFOND) * H;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  // le vert reste la couleur de repos ; elle vire au jaune puis au rouge pour qu'une chute
  // se voie du coin de l'œil sans avoir à lire le nombre
  const couleur = fps >= 50 ? '#01C853' : fps >= 30 ? '#FEC107' : '#E0524C';

  return (
    // box-none : seul le bouton reçoit les touches, le reste de l'écran continue de répondre
    <View pointerEvents="box-none" style={styles.plein}>
        <View pointerEvents="box-none" style={styles.coin}>
          <Pressable
            onPress={() => (enreg ? perfLog.arreter() : perfLog.demarrer())}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 8 }}
          >
            <MaterialCommunityIcons
              name={enreg ? 'stop-circle' : 'record-circle-outline'}
              size={18}
              color={enreg ? '#E0524C' : '#7A7A7A'}
            />
          </Pressable>
          <Text pointerEvents="none" style={[styles.nombre, { color: couleur }]}>{fps}</Text>
          <Svg width={L} height={H}>
            {serie.length > 1 && (
              <Polyline points={points} fill="none" stroke={couleur} strokeWidth="1.2" />
            )}
          </Svg>
        </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plein: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999, elevation: 9999 },
  coin: { position: 'absolute', top: 40, left: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  nombre: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'],
    textShadowColor: '#000', textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
});
