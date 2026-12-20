import type { FaceArt } from '@watchface/render';
import { arc, box, c, clearShadow, curves, grad, line, shine, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { clamp, colon, feet, figures, heart, type Point, track } from '../shared/teren.ts';
import { mountains, ridgeLine } from '../shared/teren-mountains.ts';
import { plume, skier } from '../shared/teren-skier.ts';

const cyan = '#00f3ff';
const ridge: Point[] = [
  [-18, 158],
  [28, 132],
  [55, 129],
  [92, 99],
  [117, 106],
  [135, 102],
  [164, 91],
  [186, 99],
  [235, 75],
  [245, 79],
  [270, 98],
  [297, 115],
  [312, 120],
  [338, 139],
  [355, 147],
  [382, 145],
  [405, 129],
  [417, 142],
  [449, 131],
  [485, 161],
];
const near: Point[] = [
  [-16, 223],
  [22, 213],
  [60, 191],
  [83, 190],
  [109, 178],
  [153, 151],
  [172, 146],
  [200, 164],
  [255, 182],
  [271, 191],
  [294, 190],
  [327, 198],
  [346, 212],
  [373, 209],
  [419, 226],
  [479, 236],
];
const descent = track([
  [197, 105],
  [178, 115],
  [206, 123],
  [238, 128],
  [247, 133],
  [216, 143],
  [214, 150],
  [262, 163],
  [272, 171],
  [251, 184],
  [265, 194],
  [320, 211],
  [351, 218],
]);
function slope() {
  c.translate(0, 30);
  mountains(ridge, 283, 185, -0.72, 'ice');
  mountains(near, 48, 127, 0.51, 'ice');
  box(0, 182, 480, 63, 0, grad(0, 182, 0, 234, '#00000000', '#0006', '#000'));
  box(0, 244, 480, 205, 0, '#000');
  shine(cyan, 7);
  descent.lineTo(1, '#30f5f980', 2.4);
  clearShadow();
}

function carve(i: number) {
  c.translate(0, 30);
  const u = i / 90;
  const t = clamp(0.015 + u * 1.12);
  const [x, y] = descent.sample(t);
  const [a] = descent.sample(t - 0.025),
    [b] = descent.sample(t + 0.025);
  const right = b > a;
  const k = 0.48 + 0.45 * t;
  const opacity = clamp(10 * (1 - u));
  c.globalAlpha = opacity;
  shine(cyan, 7);
  descent.lineTo(t, cyan, 3.8);
  descent.lineTo(t, '#f1ffff', 2.3, Math.max(0, t - 0.11));
  clearShadow();
  c.save();
  c.globalAlpha *= clamp(u * 9);
  plume(x, y, u, right);
  shine('#000b', 3, 1, 1);
  skier(x, y, k, Math.sin(4 * u * TAU), right, right ? 13 : -13);
  c.restore();
}

function gauges() {
  colon(311, 11, cyan, true);
  feet(183, 84, cyan, 1.12);
  line(240, 390, 240, 422, '#b3c9d2', 2);
  heart(277, 405, cyan, 0.97);
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    c.save();
    c.translate(132, 405);
    c.rotate(a);
    line(0, 0, 0, -18, cyan, 2.6);
    curves('M-5 -14L0 -9L5 -14', cyan, 2.5);
    c.restore();
  }
  arc(240, 240, 230, 141, 219, '#0e454d', 5.3);
}
export const { art, fonts }: FaceArt = {
  art: {
    etch: etching([
      '#527a8e',
      'M215 170 L211 145 H232 L236 169 M212 157 H234 M271 227 L267 201 H286 L290 227 M270 213 H287',
      2.4,
    ]),
    slope,
    carve: { frames: 90, draw: carve },
    gauges,
    ambient() {
      colon(311, 11, '#57d6ec', true, true);
      c.translate(0, 30);
      const crest = ridgeLine(ridge, 283);
      c.beginPath();
      for (let i = 0; i < 480; i++) c.lineTo(i, crest(i));
      c.strokeStyle = '#3c7791';
      c.lineWidth = 1.6;
      c.stroke();
      descent.lineTo(1, '#58bdcf', 1.8);
      skier(320, 210, 0.85, 0.58, true, 15);
    },
  },
  fonts: { time: figures(70, 102, 'block'), dim: figures(70, 102, 'block', '#c7dce9', true) },
};
