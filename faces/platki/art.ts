import type { FaceArt } from '@watchface/render';
import { at, axis, c, clearShadow, curves, disc, grad, line, radial, shine, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';

const dyes = [
  ['#ff4f79', '#ed142c', '#5e0425'],
  ['#ff750a', '#f42b03', '#8c0c06'],
  ['#ffb300', '#fe7409', '#ab4401'],
  ['#fff200', '#fedb00', '#cda400'],
  ['#b2ff37', '#62df19', '#176a1e'],
  ['#2af486', '#04c752', '#007350'],
  ['#04dfff', '#01bedf', '#007178'],
  ['#00bbff', '#005aff', '#072a99'],
  ['#475dff', '#1029cc', '#031665'],
  ['#ad4fff', '#7311f7', '#2710ac'],
  ['#ff1df9', '#b100c2', '#610369'],
  ['#ff008e', '#eb0378', '#780026'],
] as const;

const petal = 'M0 -230 C-24 -230 -47 -183 -47 -143 C-47 -96 -23 -67 0 -67 S47 -96 47 -143 C47 -183 24 -230 0 -230Z';
function blades(parity: number) {
  for (const [i, [outer, middle, base]] of dyes.entries()) {
    if (i % 2 !== parity) continue;
    axis(i * 30, () => {
      const body = radial(-19, -221, 157, outer, [0.46, middle], base);
      curves(petal, null, 0, body);
      // The alternating sheets slide across one another like tinted glass.
      c.clip(new Path2D(petal));
      c.globalCompositeOperation = 'lighter';
      curves(petal, '#ffffff2c', 2, grad(-47, -145, 47, -145, '#ffbca628', '#fffafa00', '#ae85db28'));
      for (const side of [-1, 1])
        at(0, 0, side * 30, () => {
          const other = dyes[(i + side + 12) % 12] as (typeof dyes)[number];
          c.globalAlpha = parity ? 0.47 : 0.31;
          curves(petal, '#ffffff46', 1.8, grad(0, -195, 0, -85, other[0], other[1], other[2]));
        });
    });
  }
}
function hand(length: number, width: number, dim = false) {
  return {
    pivot: [240, 240] as [number, number],
    draw() {
      c.lineCap = 'round';
      if (!dim) shine('#030313aa', 6, 1, 4);
      line(240, 240, 240, 240 - length, dim ? '#aaaaab' : '#ffffff', dim ? 4 : width);
    },
  };
}

export const fonts: FaceArt['fonts'] = {};
export const art: FaceArt['art'] = {
  etch: etching(
    ['#814858', 'M240 194 Q220 154 240 125 Q260 154 240 194 M217 200 Q180 176 182 141 M263 200 Q300 176 298 141'],
    ['#396379', 'M240 286 Q220 326 240 355 Q260 326 240 286 M217 280 Q180 304 182 339 M263 280 Q300 304 298 339'],
    ['#614780', 'M194 240 Q154 220 125 240 Q154 260 194 240'],
    ['#807235', 'M286 240 Q326 220 355 240 Q326 260 286 240'],
  ),
  even: {
    pivot: [240, 240],
    draw() {
      blades(0);
    },
  },
  odd: {
    pivot: [240, 240],
    draw() {
      blades(1);
    },
  },
  // A soft wave runs along the inner tips, leaving the central time clear.
  bloom: {
    frames: 48,
    draw(frame) {
      for (let i = 0; i < 12; i++) {
        const k = Math.max(0, Math.cos(TAU * (frame / 48 - i / 12))) ** 5;
        if (k < 0.01) continue;
        axis(30 * i, () => {
          c.globalAlpha = 0.5 * k;
          disc(0, -78, 25, radial(0, -78, 25, '#ffffffb0', '#ffffff00'));
        });
      }
    },
  },
  dew: {
    frames: 32,
    draw(frame) {
      const t = frame / 31;
      for (let i = 0; i < 12; i++)
        axis(30 * i + 5 * Math.sin(TAU * t), () => {
          c.globalAlpha = Math.sin(Math.PI * t) ** 2;
          for (let j = 0; j < 3; j++) {
            disc(0, -40 - (145 - j * 11) * t, 4 - j, '#ffffff');
          }
        });
    },
  },
  hour: hand(120, 21),
  minute: hand(186, 14),
  second: {
    pivot: [240, 240],
    draw() {
      c.lineCap = 'round';
      line(240, 240, 240, 26, '#ff80c8', 4.5);
    },
  },
  pin() {
    shine('#16062988', 4, 0, 1.5);
    disc(240, 240, 14, 'white');
    clearShadow();
  },
  dim() {
    for (const [i, [color]] of dyes.entries()) {
      axis(i * 30, () => {
        c.globalAlpha = 0.76;
        c.translate(0, -138);
        c.scale(0.37, 0.37);
        curves(petal, color, 4.7);
      });
    }
  },
  dimHour: hand(120, 21, true),
  dimMinute: hand(186, 14, true),
  dimPin() {
    disc(240, 240, 5, '#c7c7c7');
  },
};
