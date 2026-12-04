// Graphe de cinétique (1.64) — style arrêté sur planche :
//   aire pleine sous la courbe, trait d'épaisseur uniforme, point plein à chaque prise,
//   plein jusqu'à maintenant puis pointillé, grille toutes les 6 h, repère pointillé à 1,
//   verticale « maintenant ». L'axe vertical s'adapte, avec 1 = dose habituelle au minimum.
import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, { Path, Circle, Line, Text as SvgText, G } from 'react-native-svg';
import { theme } from '../theme';
import { serie, maxSerie, valeur, amplitude, dureeTotale } from '../utils/kinetics';

const { width: SCREEN_W } = Dimensions.get('window');
const H_MS = 3600000;

// Courbe principale
// prises : [{ timestamp, dosage, k, color }]  (k = cinétique résolue)
// fenetreH : largeur de la fenêtre en heures, centrée sur maintenant (le passé en occupe 3/4)
export default function KineticChart({
  prises = [],
  fenetreH = 24,
  now = Date.now(),
  height = 170,
  width = SCREEN_W - 32,
  color = theme.colors.text,
}) {
  const padL = 2;
  const padR = 2;
  const padT = 10;
  const padB = 18;

  const t1 = now + (fenetreH * H_MS) / 4;
  const t0 = t1 - fenetreH * H_MS;

  const { pts, max, prisesVisibles } = useMemo(() => {
    const utiles = prises.filter((p) => p.k && p.timestamp <= t1
      && p.timestamp + dureeTotale(p.k) * 60000 >= t0);
    const points = serie(utiles, t0, t1, 240);
    return { pts: points, max: maxSerie(points), prisesVisibles: utiles };
  }, [prises, t0, t1]);

  const w = width - padL - padR;
  const h = height - padT - padB;
  const X = (ts) => padL + ((ts - t0) / (t1 - t0)) * w;
  const Y = (v) => padT + h - (v / max) * h;

  if (!prisesVisibles.length) {
    return (
      <View style={[styles.vide, { width, height }]}>
        <Text style={styles.videTxt}>Aucune prise sur la période</Text>
      </View>
    );
  }

  // Trait : plein jusqu'à maintenant, pointillé ensuite
  const avant = pts.filter((p) => p.ts <= now);
  const apres = pts.filter((p) => p.ts >= now);
  const toPath = (list) => list.map((p, i) => `${i ? 'L' : 'M'}${X(p.ts).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ');
  const aire = `${toPath(pts)} L${X(pts[pts.length - 1].ts).toFixed(1)} ${(padT + h).toFixed(1)} L${X(pts[0].ts).toFixed(1)} ${(padT + h).toFixed(1)} Z`;

  // Grille : toutes les 6 h sur 24 h, adaptée aux autres fenêtres
  const pasH = fenetreH <= 6 ? 1 : fenetreH <= 12 ? 3 : fenetreH <= 24 ? 6 : fenetreH <= 48 ? 12 : 24;
  const gridTs = [];
  const base = Math.ceil(t0 / (pasH * H_MS)) * pasH * H_MS;
  for (let ts = base; ts <= t1; ts += pasH * H_MS) gridTs.push(ts);

  const yUn = Y(1);

  return (
    <Svg width={width} height={height}>
      {/* grille verticale + heures */}
      {gridTs.map((ts) => (
        <G key={ts}>
          <Line x1={X(ts)} y1={padT} x2={X(ts)} y2={padT + h} stroke={theme.colors.border} strokeWidth={1} />
          <SvgText x={X(ts)} y={height - 5} fontSize="9" fill={theme.colors.textFaint} textAnchor="middle">
            {new Date(ts).getHours()}h
          </SvgText>
        </G>
      ))}

      {/* repère « dose habituelle » */}
      {max > 1.02 && (
        <>
          <Line
            x1={padL} y1={yUn} x2={padL + w} y2={yUn}
            stroke={theme.colors.border} strokeWidth={1} strokeDasharray="3 3"
          />
          <SvgText x={padL + 2} y={yUn - 3} fontSize="9" fill={theme.colors.textFaint}>1</SvgText>
        </>
      )}

      {/* aire + courbe */}
      <Path d={aire} fill={color} opacity={0.22} />
      {avant.length > 1 && <Path d={toPath(avant)} stroke={color} strokeWidth={1.6} fill="none" />}
      {apres.length > 1 && (
        <Path d={toPath(apres)} stroke={color} strokeWidth={1.6} fill="none" strokeDasharray="3 3" opacity={0.8} />
      )}

      {/* maintenant */}
      <Line
        x1={X(now)} y1={padT - 4} x2={X(now)} y2={padT + h}
        stroke={theme.colors.text} strokeWidth={1} opacity={0.5}
      />

      {/* un point plein par prise */}
      {prisesVisibles.map((p, i) => {
        if (p.timestamp < t0) return null;
        const pt = pts.reduce((best, q) => (
          Math.abs(q.ts - p.timestamp) < Math.abs(best.ts - p.timestamp) ? q : best
        ), pts[0]);
        return (
          <Circle
            key={`${p.timestamp}-${i}`}
            cx={X(p.timestamp)} cy={Y(pt.v)} r={3}
            fill={p.color || color}
          />
        );
      })}
    </Svg>
  );
}

// Aperçu minuscule d'une cinétique seule, pour les listes (une dose, à t = 0)
export function KineticSpark({ k, width = 56, height = 22, color = theme.colors.textMuted }) {
  if (!k) return <View style={{ width, height }} />;
  const total = dureeTotale(k);
  const n = 40;
  const d = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * total;
    const x = 1 + (i / n) * (width - 2);
    const y = height - 1 - valeur(k, t) * (height - 3);
    d.push(`${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return (
    <Svg width={width} height={height}>
      <Path d={`${d.join(' ')} L${width - 1} ${height - 1} L1 ${height - 1} Z`} fill={color} opacity={0.18} />
      <Path d={d.join(' ')} stroke={color} strokeWidth={1.2} fill="none" />
    </Svg>
  );
}

// Prépare les prises pour le graphe : résolution de la cinétique et couleur de la substance
export function prisesPourGraphe(consumptions, resoudre, couleurDe) {
  const out = [];
  for (const c of consumptions) {
    const k = resoudre(c.kineticId);
    if (!k) continue;
    out.push({
      timestamp: c.timestamp,
      dosage: c.dosage != null ? parseFloat(c.dosage) : null,
      k,
      color: couleurDe ? couleurDe(c.substanceId) : null,
    });
  }
  return out;
}

export { amplitude };

const styles = StyleSheet.create({
  vide: { alignItems: 'center', justifyContent: 'center' },
  videTxt: { color: theme.colors.textFaint, fontSize: theme.font.sizes.sm, fontWeight: '300' },
});
