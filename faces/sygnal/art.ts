import type { FaceArt } from '@watchface/render';
import {
  arc,
  at,
  axis,
  box,
  c,
  clearShadow,
  cone,
  curves,
  dial,
  disc,
  grad,
  line,
  poly,
  radial,
  shine,
  TAU,
} from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';

const amber = '#ff6816';
const steel = (x: number, y: number) =>
  cone(x, y, 0.62, '#444955', '#eee6de', '#474851', '#f6f7fc', '#161519', '#cbc6c2', '#444955');
function marker(x: number) {
  const edge = grad(x - 9, 0, x + 9, 0, '#1c1c22', '#eae4dc', '#514944', '#e7dfd9', '#ffffff', '#393135');
  shine('#000e', 4, 0, 4);
  box(x - 9, -234, 18, 42, 3, edge, '#0c090a', 1.3);
  clearShadow();
  box(x - 6, -232, 12, 37, 2, grad(x, -232, x, -194, '#696270', '#fff5eb', '#ffffff', '#d6c9bf'), '#393544', 0.8);
  line(x - 5, -229, x - 5, -196, '#ffffffaa', 1);
}

function face() {
  dial(240, radial(218, 160, 301, '#29282d', '#18171c', '#070709'));
  for (let i = 1; i < 200; i += 1.8) {
    dial(i, null, '#ffffff24', 0.55);
  }
  dial(200, null, steel(240, 240), 1.2);
  for (let i = 202; i <= 240; i += 1.3) dial(i, null, '#ffffff18', 0.45);
  for (let i = 0; i < 12; i++) {
    axis(i * 30, () => {
      if (i === 0) {
        marker(-11);
        marker(11);
      } else marker(0);
    });
  }
  box(172, 88, 136, 46, 9, '#050506', amber, 2.4);
  for (const [x, y, r] of [
    [121, 240, 64],
    [359, 240, 64],
    [240, 350, 68],
  ] as const) {
    shine('#000000e0', 5, 0, 5);
    disc(x, y, r + 3, '#050505');
    clearShadow();
    disc(x, y, r + 1, steel(x, y));
    disc(x, y, r - 2, radial(x, y - 20, r * 1.3, '#171519', '#040405', '#0e0e10'));
    for (let i = 0; i < 24; i++) arc(x, y, r - 10, 181 + i * 15, 194 + i * 15, '#201e22', 10);
  }
  at(359, 222, 0, () =>
    curves('M1 -16L-13 3H-4L-8 17L11 -5H3L10 -16Z', null, 0, grad(0, -16, 0, 16, '#ffc038', '#ff7b00')),
  );
}
function gauge(x: number, y: number, r: number) {
  return {
    frames: 25,
    draw(level: number) {
      for (let i = 0; i < level; i++) {
        const tone = i % 2 ? '#fff9f5' : grad(x, y - r, x, y + r, '#ff8b20', '#ff5308', '#ff4c04');
        // Grow from twelve o'clock around both sides, leaving the gap below the reading.
        const index = i % 2 ? -Math.ceil(i / 2) : i / 2;
        arc(x, y, r, 1 + index * 15, 14 + index * 15, tone, 10);
      }
    },
  };
}
function heart(frame: number) {
  at(121, 222, 0, () => {
    const k = 0.88 + 0.046 * frame;
    c.scale(k, k);
    if (frame > 0) shine('#ff390060', frame);
    curves('M0 15L-11 5C-24 -6 -11 -21 0 -10C11 -21 24 -6 11 5Z', null, 0, grad(0, -13, 0, 14, '#ff9730', '#ff5111'));
  });
}
function steps(frame: number) {
  for (const s of [-1, 1]) {
    const p = (Math.cos((TAU * frame) / 24) * s + 1) / 2;
    at(240 + s * 9, 331 + s * 3 - 3 * p, 9 * s, () => {
      c.globalAlpha = 0.72 + 0.28 * p;
      curves('M-4 4Q-9 -12 -3 -14Q8 -16 5 4ZM-4 7H5Q4 14 0 14Q-4 14 -4 7Z', null, 0, '#fff');
    });
  }
}

function blade(length: number, wide: number) {
  return {
    pivot: [240, 240] as [number, number],
    draw() {
      at(240, 240, 0, () => {
        const end = -length;
        const shape = `M-7 11L-6 -19L${-wide} -47V${end + 22}L0 ${end}L${wide} ${end + 22}V-47L6 -19L7 11Z`;
        shine('#000', 4, 1, 3);
        curves(shape, '#050506', 2.2, steel(0, -18));
        clearShadow();
        curves(shape, '#f1f0f3', 0.9, grad(-wide, 0, wide, 0, '#282731', '#f1e8e4', '#868088', '#2b2627', '#f7f4ef'));
        poly([0, end, wide, end + 22, 0, end + 46, -wide, end + 22], '#fff');
        poly([-wide + 3, end + 29, 0, end + 39, wide - 3, end + 29, wide - 3, -47, 0, -36, -wide + 3, -47], '#060609');
        line(-wide + 3, end + 30, -wide + 3, -47, '#ffffff90', 0.75);
      });
    },
  };
}
function outline(length: number, width: number) {
  return {
    pivot: [240, 240] as [number, number],
    draw() {
      poly(
        [
          237,
          239,
          240 - width,
          200,
          240 - width,
          258 - length,
          240,
          240 - length,
          240 + width,
          258 - length,
          240 + width,
          200,
          243,
          239,
        ],
        null,
        '#bdbbb8',
        2,
      );
    },
  };
}
export const art: FaceArt['art'] = {
  etch: etching(
    ['#784832', 'M179 346 Q240 406 301 346 M196 329 Q240 370 284 329 M215 311 Q240 332 265 311', 3],
    ['#a96f3c', 'M240 283 V291', 5],
  ),
  face,
  heart: { frames: 5, draw: heart },
  steps: { frames: 24, draw: steps },
  pulseRing: gauge(121, 240, 54),
  chargeRing: gauge(359, 240, 54),
  goalRing: gauge(240, 350, 58),
  // Run a specular reflection over the applied markers on wake and on touch.
  gleam: {
    frames: 30,
    draw(frame) {
      for (let i = 0; i < 12; i++) {
        const k = Math.max(0, 1 - Math.abs(i - frame * 0.5 + 2) / 2);
        if (!k) continue;
        axis(i * 30, () => {
          c.globalAlpha = k;
          const x = i === 0 ? -10 : 0;
          disc(x, -213, 24, radial(x, -213, 24, '#fff', '#ff8a1410', '#ff7b0000'));
        });
      }
    },
  },
  hour: blade(138, 12),
  minute: blade(199, 8),
  second: {
    pivot: [240, 240],
    draw() {
      shine('#000c', 2, 1, 2);
      line(240, 284, 240, 26, amber, 2.3);
      clearShadow();
      box(236.5, 261, 7, 28, 2, amber);
    },
  },
  pin() {
    disc(240, 240, 17, steel(240, 240));
    disc(240, 240, 12, '#201f20', amber, 3);
    disc(240, 240, 4, '#050508', '#888483', 1);
  },
  dim() {
    for (let i = 0; i < 12; i++)
      axis(i * 30, () => {
        box(-2.2, -228, 4.4, 22, 1, i % 3 ? '#777477' : '#ae5c20');
      });
  },
  dimHour: outline(138, 10),
  dimMinute: outline(199, 6),
  dimPin() {
    disc(240, 240, 7, '#000', '#af642c', 2);
  },
};
export const fonts: FaceArt['fonts'] = {};
