// Graphe de cinétique (1.64) — style arrêté sur planche :
//   aire pleine sous la courbe, trait d'épaisseur uniforme, point plein à chaque prise,
//   plein jusqu'à maintenant puis pointillé, grille toutes les 6 h, repère pointillé à 1,
//   verticale « maintenant », bien marquée. L'axe vertical s'adapte, avec 1 = une prise.
import React, { useMemo } from 'react';
import { View, Dimensions } from 'react-native';
import Svg, { Path, Circle, Line, Text as SvgText, G } from 'react-native-svg';
import { theme } from '../theme';
import { serie, maxSerie, valeur, dureeTotale } from '../utils/kinetics';
import { chrono, compter } from '../utils/perfLog';

const { width: SCREEN_W } = Dimensions.get('window');
const H_MS = 3600000;

// Courbe principale
// prises : [{ timestamp, k, color }]  (k = cinétique résolue)
// fenetreH : largeur de la fenêtre en heures, centrée sur maintenant (le passé en occupe 3/4)
export default function KineticChart({
  prises = [],
  fenetreH = 24,
  nowBrut = Date.now(),
  height = 170,
  width = SCREEN_W - 32,
  color = theme.colors.text,
}) {
  // 1.79 : `now` valait Date.now() à chaque rendu, donc t0 et t1 changeaient à chaque fois et
  // le useMemo ne servait à rien : jusqu'à 240 points par courbe recalculés à chaque rendu du
  // parent. Arrondi à la minute, la valeur est stable et le cache tient. Le décalage maximal
  // est de 60 s, invisible même sur la fenêtre de 3 h.
  compter('KineticChart');
  const now = Math.floor(nowBrut / 60_000) * 60_000;

  const padL = 2;
  const padR = 2;
  const padT = 10;
  const padB = 18;

  const t1 = now + (fenetreH * H_MS) / 4;
  const t0 = t1 - fenetreH * H_MS;

  // 1.72 : une courbe par groupe (une par substance au global). Additionner les niveaux de
  // deux molécules en un seul nombre n'avait aucun sens, et la saturation du redose se
  // calculait entre substances différentes.
  const { groupes, max, prisesVisibles } = useMemo(() => chrono('cinétique : calcul des courbes', () => {
    const utiles = prises.filter((p) => p.k && p.timestamp <= t1
      && p.timestamp + dureeTotale(p.k) * 60000 >= t0);
    const paquets = new Map();
    for (const p of utiles) {
      const gid = p.gid ?? '*';
      if (!paquets.has(gid)) paquets.set(gid, { gid, col: p.color || color, prises: [] });
      paquets.get(gid).prises.push(p);
    }
    const gs = [...paquets.values()].map((g) => {
      const pts = serie(g.prises, t0, t1, 240);
      return { ...g, pts, pic: maxSerie(pts) };
    });
    // les plus basses tracées en dernier, donc par-dessus : elles ne disparaissent pas
    gs.sort((a, b) => b.pic - a.pic);
    // 1.73 : le plateau ne touche plus le haut du cadre — à 100 % il donnait l'impression
    // d'avoir saturé quelque chose, alors qu'une dose normale vaut 1 par construction
    return { groupes: gs, max: Math.max(1, ...gs.map((g) => g.pic)) * 1.5, prisesVisibles: utiles };
  }), [prises, t0, t1, color]);

  const w = width - padL - padR;
  const h = height - padT - padB;
  const X = (ts) => padL + ((ts - t0) / (t1 - t0)) * w;
  const Y = (v) => padT + h - (v / max) * h;

  // Rien à tracer : cadre vide, c'est la page qui explique pourquoi
  if (!prisesVisibles.length) return <View style={{ width, height }} />;

  const toPath = (list) => list.map((p, i) => `${i ? 'L' : 'M'}${X(p.ts).toFixed(1)} ${Y(p.v).toFixed(1)}`).join(' ');
  const aireDe = (pts) => `${toPath(pts)} L${X(pts[pts.length - 1].ts).toFixed(1)} ${(padT + h).toFixed(1)} L${X(pts[0].ts).toFixed(1)} ${(padT + h).toFixed(1)} Z`;

  // Grille : toutes les 6 h sur 24 h, adaptée aux autres fenêtres
  const pasH = fenetreH <= 6 ? 1 : fenetreH <= 12 ? 3 : fenetreH <= 24 ? 6 : fenetreH <= 48 ? 12 : 24;
  const gridTs = [];
  const base = Math.ceil(t0 / (pasH * H_MS)) * pasH * H_MS;
  for (let ts = base; ts <= t1; ts += pasH * H_MS) gridTs.push(ts);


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

      {/* aires d'abord, toutes les courbes par-dessus : une aire ne recouvre jamais un trait */}
      {groupes.map((g) => (
        <Path key={`a-${g.gid}`} d={aireDe(g.pts)} fill={g.col} opacity={groupes.length > 1 ? 0.1 : 0.22} />
      ))}
      {groupes.map((g) => {
        const avant = g.pts.filter((q) => q.ts <= now);
        const apres = g.pts.filter((q) => q.ts >= now);
        return (
          <G key={`c-${g.gid}`}>
            {avant.length > 1 && <Path d={toPath(avant)} stroke={g.col} strokeWidth={1.6} fill="none" />}
            {apres.length > 1 && (
              <Path d={toPath(apres)} stroke={g.col} strokeWidth={1.6} fill="none" strokeDasharray="3 3" opacity={0.8} />
            )}
          </G>
        );
      })}

      {/* maintenant */}
      <Line
        x1={X(now)} y1={padT - 4} x2={X(now)} y2={padT + h}
        stroke={theme.colors.text} strokeWidth={2.5} opacity={0.9}
      />

      {/* un point plein par prise */}
      {prisesVisibles.map((p, i) => {
        if (p.timestamp < t0) return null;
        const g = groupes.find((x) => x.gid === (p.gid ?? '*')) || groupes[0];
        const pt = g.pts.reduce((best, q) => (
          Math.abs(q.ts - p.timestamp) < Math.abs(best.ts - p.timestamp) ? q : best
        ), g.pts[0]);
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
    out.push({ timestamp: c.timestamp, k, color: couleurDe ? couleurDe(c.substanceId) : null });
  }
  return out;
}
