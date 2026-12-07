// 1.80 : compteur de performance, activable dans Paramètres › Debug.
//
// Ce qu'il mesure, et ce qu'il ne mesure pas : requestAnimationFrame est cadencé par le fil
// JavaScript, celui où tournent nos composants, nos mémos et nos calculs de courbes. C'est donc
// un indicateur fidèle de NOS ralentissements. En revanche, un à-coup venant du fil natif
// (mise en page Android, décodage d'image) n'y apparaîtra pas : le compteur restera à 60 alors
// que l'écran saccade. Autrement dit, un creux ici est toujours un vrai problème de notre code ;
// l'absence de creux ne prouve pas que tout va bien.
import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polyline, Line } from 'react-native-svg';
import { useStore } from '../store';

const PAS_MS = 500;              // une mesure toutes les demi-secondes
const FENETRE_S = 30;            // 30 s d'historique
const N = (FENETRE_S * 1000) / PAS_MS;  // 60 points
const L = 104;                   // largeur du tracé
const H = 26;                    // hauteur du tracé
const PLAFOND = 60;

export default function PerfOverlay() {
  const actif = useStore((s) => s.perfOverlay);
  const [serie, setSerie] = useState(() => []);
  const [fps, setFps] = useState(0);
  const frames = useRef(0);
  const raf = useRef(null);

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

  // le tracé est calé à droite : le présent est au bord droit, le passé défile vers la gauche
  const points = serie.map((v, i) => {
    const x = L - (serie.length - 1 - i) * (L / (N - 1));
    const y = H - (Math.max(0, Math.min(PLAFOND, v)) / PLAFOND) * H;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');

  const creux = serie.length ? Math.min(...serie) : 0;
  const couleur = fps >= 50 ? '#01C853' : fps >= 30 ? '#FEC107' : '#E0524C';

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <View style={styles.boite}>
        <View style={styles.ligne}>
          <Text style={[styles.gros, { color: couleur }]}>{fps}</Text>
          <Text style={styles.unite}>fps</Text>
          <Text style={styles.min}>min {creux}</Text>
        </View>
        <Svg width={L} height={H}>
          {/* repères 30 et 60 */}
          <Line x1="0" y1={H / 2} x2={L} y2={H / 2} stroke="#3A3A3A" strokeWidth="0.5" />
          <Line x1="0" y1="0.5" x2={L} y2="0.5" stroke="#2A2A2A" strokeWidth="0.5" />
          {serie.length > 1 && (
            <Polyline points={points} fill="none" stroke={couleur} strokeWidth="1.2" />
          )}
        </Svg>
        <Text style={styles.legende}>30 s · fil JS</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999, elevation: 9999 },
  boite: {
    position: 'absolute', top: 42, left: 8,
    backgroundColor: 'rgba(0,0,0,0.82)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6,
    borderWidth: StyleSheet.hairlineWidth, borderColor: '#3A3A3A',
  },
  ligne: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 3 },
  gros: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  unite: { color: '#7A7A7A', fontSize: 10 },
  min: { color: '#7A7A7A', fontSize: 10, marginLeft: 6, fontVariant: ['tabular-nums'] },
  legende: { color: '#5A5A5A', fontSize: 8, marginTop: 2, letterSpacing: 0.3 },
});
