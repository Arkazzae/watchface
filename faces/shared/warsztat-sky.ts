import {
  at,
  c,
  clearShadow,
  cone,
  curves,
  disc,
  grad,
  type Paint,
  radial,
  rng,
  shine,
  TAU,
} from '@watchface/render/paint';

const two =
  'M-17 26 C-11 13 10 5 10 -15 Q10 -28 -1 -28 C-9 -28 -15 -19 -9 -17 C-3 -17 -2 -7 -10 -7 Q-18 -7 -18 -15 C-18 -33 17 -38 19 -16 C21 -2 5 6 -12 21 H7 Q15 21 18 15 L16 29 H-17Z';
export const numerals = {
  noon: 'M-16 -19 Q-6 -21 1 -30 L4 -30 V22 Q4 27 12 27 V29 H-15 V27 Q-6 27 -6 22 V-19 Q-11 -16 -16 -16Z',
  two,
  three:
    'M-16 -29H17V-26L-4 -4C24 -13 26 29 -6 29 Q-20 29 -20 20 Q-18 15 -14 17 Q-11 18 -13 23 C-12 30 9 28 9 9 Q9 -6 -7 0 L-8 -3 L9 -22 H-6 Q-15 -22 -17 -16Z',
  nine: 'M-10 29 Q8 21 10 -3 C5 10 -19 11 -19 -10 C-19 -34 17 -38 19 -10 Q22 22 -10 31 ZM0 -26 C-13 -26 -12 3 0 3 C12 3 14 -26 0 -26Z',
} as const;

export const gold = (x: number, y: number) =>
  cone(x, y, -1.7, '#fff6d8', '#9f6829', '#ffe2a8', '#8e5c28', '#ffd891', '#84511a', '#ffecb4', '#fff6d8');

export function raised(path: string, x: number, y: number, scale: number, blue = false) {
  at(x, y, 0, () => {
    c.scale(scale, scale);
    shine(blue ? '#210e1138' : '#000e', 3, 1, 2.4);
    curves(path, null, 0, blue ? '#fcfcf8' : '#482200');
    clearShadow();
    const surface = blue
      ? grad(-10, -25, 9, 24, '#0c2142', '#182d51', '#061128')
      : grad(-16, -24, 18, 24, '#f1cb85', '#99642b', '#fff5d5', '#c4914c', '#663b17', '#edbd71');
    curves(path, blue ? '#162438' : '#eec888', 0.8, surface);
    if (!blue) {
      c.clip(new Path2D(path), 'evenodd');
      c.translate(0.8, 1.1);
      curves(path, '#ffffe4', 1.2);
    }
  });
}
export function sparkle(x: number, y: number, r: number, ink: Paint = '#ffe8a5') {
  at(x, y, 0, () => {
    c.scale(r, r);
    curves('M0 -1Q.05 -.08 .88 0Q.06 .09 0 1Q-.06 .09 -.88 0Q-.05 -.08 0 -1', null, 0, ink);
    disc(0, 0, 0.1, '#fff8dd');
  });
}

export function stardust(count: number, x: number, y: number, r: number) {
  const rand = rng(391);
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU,
      d = Math.sqrt(rand()) * r;
    const px = x + d * Math.cos(a),
      py = y + d * Math.sin(a);
    const k = rand();
    c.globalAlpha = 0.16 + 0.78 * k;
    if (k > 0.992) sparkle(px, py, 2 + rand() * 2);
    else disc(px, py, 0.19 + 0.86 * k ** 3, i % 4 ? '#efb767' : '#cadffa');
  }
  c.globalAlpha = 1;
}

// The lit edge is a half-circle and the terminator is the visible part of an ellipse.
// WFF's eight phases start at new moon and proceed through waxing to waning.
export function moon(cx: number, cy: number, radius: number, phase = 4, dim = false) {
  const rand = rng(8567);
  at(cx, cy, 0, () => {
    c.scale(radius / 60, radius / 60);
    if (dim) disc(0, 0, 60, null, '#51422a', 1.3);
    else disc(0, 0, 60, '#0d1b3d', '#816432', 0.6);
    if (phase === 0) return;
    const terminator = Math.cos((TAU * phase) / 8);
    // Flip the visible segment, not the texture or the light source.
    const side = phase > 4 ? -1 : 1;
    c.beginPath();
    c.arc(0, 0, 60, (-side * Math.PI) / 2, ((2 - side) * Math.PI) / 2);
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI;
      c.lineTo(side * 60 * terminator * Math.sin(a), side * 60 * Math.cos(a));
    }
    c.closePath();
    if (dim) {
      c.lineWidth = 2;
      c.strokeStyle = '#b39452';
      c.stroke();
      return;
    }
    c.clip();
    disc(0, 0, 60, radial(19, -38, 112, '#fff7dd', '#ffcf7e', '#b17432', '#562d14'));
    for (let i = 0; i < 380; i++) {
      const x = rand() * 120 - 60,
        y = rand() * 120 - 60,
        r = 0.55 + 8 * rand() ** 5;
      c.globalAlpha = 0.17 + 0.5 * rand();
      disc(x - 0.24 * r, y + 0.18 * r, r, '#ffe9b5');
      disc(x, y, r, grad(x, y - r, x, y + r, '#754115', '#dda355', '#ffe3ad'));
    }
    for (let i = 0; i < 5300; i++) {
      c.globalAlpha = rand() * 0.65;
      disc(rand() * 120 - 60, rand() * 120 - 60, 0.24 + rand() * 0.66, i % 3 ? '#fff5cd' : '#7e4920');
    }
    c.globalAlpha = 1;
    disc(0, 0, 59, null, '#fff1c8', 2);
  });
}
export function pivot() {
  disc(240, 240, 14, gold(240, 240), '#875923', 1);
  disc(240, 240, 10, gold(244, 235), '#fff4cd', 1.1);
  disc(240, 240, 5, grad(237, 236, 243, 245, '#fff', '#414752', '#0d0e18'), '#e5bf7c', 1);
}

export function needle(length: number, width: number, ink: string) {
  return {
    pivot: [240, 240] as [number, number],
    draw() {
      at(240, 240, 0, () => curves(`M0 ${-length} L${width} -42 L1 5 H-1 L${-width} -42Z`, ink, 1.6));
    },
  };
}
export function dimPin() {
  disc(240, 240, 4, '#aaa79f');
}
