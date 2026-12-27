import type { ArtEntry, BitmapFontArt, FaceArt } from '@watchface/render';
import { at, box, c, clearShadow, curves, disc, grad, line, poly, radial, rng, shine } from '@watchface/render/paint';

const housing = new Image();
housing.src = new URL('./housing.png', import.meta.url).href;
await housing.decode();

// Positions of the glass, anode screens and meter stud on the unlit plate.
const centers = [94, 187, 293, 386];
const faceY = 232;

// One-piece cathodes. The small returns at the ends of the wire are intentional.
const wires = [
  'M0 -51 C-17 -51 -26 -37 -26 -10 V10 C-26 37 -17 51 0 51 C17 51 26 37 26 10 V-10 C26 -37 17 -51 0 -51 Z',
  'M-20 -30 L4 -51 V50 H-16 H23',
  'M-26 -27 C-24 -60 24 -61 25 -28 C25 -7 5 5 -11 23 L-26 44 V51 H27',
  'M-24 -49 H24 V-44 L-4 -9 C42 -12 32 61 -6 51 Q-23 49 -27 31',
  'M16 50 V-49 H11 L-29 17 V21 H28',
  'M24 -50 H-20 L-25 -5 C-9 -17 26 -18 26 17 C26 57 -13 60 -27 36',
  'M19 -49 C-14 -53 -28 -15 -26 22 C-24 62 25 61 26 22 C27 -17 -11 -17 -25 6',
  'M-28 -35 V-49 H27 V-44 L-10 50',
  'M0 -3 C-32 -11 -29 -51 0 -51 C29 -51 32 -11 0 -3 C-38 7 -33 51 0 51 C33 51 38 7 0 -3 Z',
  'M-20 49 C12 52 28 13 26 -22 C24 -62 -25 -61 -26 -22 C-27 17 11 17 25 -6',
];

function round() {
  c.lineCap = c.lineJoin = 'round';
}

// Several dark cathodes sit behind the selected figure. Fine, staggered edges only.
function stack() {
  round();
  for (const [i, d] of wires.entries()) {
    at((i - 5) * 0.45, (5 - i) * 0.45, 0, () => {
      curves(d, '#080502c9', 1.8);
      c.translate(-0.25, -0.45);
      curves(d, i % 3 === 0 ? '#82674c77' : '#74594056', 0.85);
    });
  }
}

function chassis() {
  c.imageSmoothingQuality = 'high';
  c.drawImage(housing, 0, 0, 480, 480);
  // Crush shadow noise in the recesses to OLED black, retaining the metal highlights.
  const img = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const px = img.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] as number,
      g = px[i + 1] as number,
      b = px[i + 2] as number;
    const peak = Math.max(r, g, b);
    if (peak >= 76) continue;
    const gain = Math.max(0, (peak - 29) / 47);
    px[i] = r * gain;
    px[i + 1] = g * gain;
    px[i + 2] = b * gain;
  }
  c.putImageData(img, 0, 0);
  for (const x of centers) {
    at(x, faceY, 0, stack);
    // Specular highlights on the pressed glass and contacts below the wire stack.
    for (const side of [-1, 1]) {
      at(x, faceY, 0, () => {
        c.scale(side, 1);
        line(39, -44, 39, 45, grad(0, -44, 0, 45, '#ffb46400', '#ff82355f', '#ff6f1600'), 0.9);
        line(37, -34, 37, 43, grad(0, -34, 0, 43, '#ff883700', '#ff6b0f3f', '#fc7a0c00'), 1.7);
        line(5, 55, 5, 72, grad(5, 55, 5, 72, '#eb903600', '#ffac6a72', '#cd541400'), 0.9);
      });
    }
  }
  for (const y of [219, 245]) {
    disc(240, y, 5.4, '#0e0702', grad(240, y - 5, 240, y + 5, '#ae906b', '#39281e', '#735132'), 0.85);
    shine('#ff4200', 7);
    disc(240, y, 3.8, radial(240, y, 4, '#fff8cd', '#ffa323', '#ff4e00', '#a52400'));
    clearShadow();
  }
}

function discharge(path: SVGPathElement, progress: number) {
  round();
  const d = path.getAttribute('d') as string;
  const length = path.getTotalLength(),
    pos = length * progress;
  // A faint excitation is visible over the whole selected wire even on the first frame.
  if (progress < 1) {
    curves(d, '#962d0b', 3.3);
    curves(d, '#eb7029', 1.4);
    if (progress === 0) return;
    c.setLineDash([pos, length * 2]);
  }
  c.globalCompositeOperation = 'lighter';
  shine('#ff2f00', 11);
  curves(d, '#ff35005e', 10.6);
  shine('#ff4c00', 6.8);
  curves(d, '#ff4a0096', 7.4);
  clearShadow();
  c.globalCompositeOperation = 'source-over';
  curves(d, '#ff6104', 6.4);
  curves(d, '#ff9312', 4.7);
  curves(d, grad(0, -50, 0, 51, '#fff586', '#ffbd32', '#fffac4', '#ffcb47', '#ffec93'), 3.25);
  // Fine dark bronze line inside the orange discharge, like a cold wire seen edge-on.
  curves(d, '#bd3703ce', 1.05);
  if (progress > 0 && progress < 1) {
    c.setLineDash([]);
    const p = path.getPointAtLength(pos);
    c.globalCompositeOperation = 'lighter';
    disc(p.x, p.y, 16, radial(p.x, p.y, 16, '#ffffe9', '#ff6a09a0', '#ff340000'));
    disc(p.x, p.y, 3.3, '#fff8b6');
  }
}

// Bake only valid digit/position pairs. Each animation stops on the illuminated
// wire. Wear OS chooses the live number, even when the time changes mid-strike.
const numbers: Record<string, ArtEntry> = {};
for (const [slot, x] of centers.entries()) {
  const count = slot === 0 ? 3 : slot === 2 ? 6 : 10;
  for (let digit = 0; digit < count; digit++) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', wires[digit] as string);
    numbers[`nixie_${slot}_${digit}`] = {
      crop: [x - 44, faceY - 70, 88, 140],
      frames: 17 + slot,
      draw(frame) {
        const t = Math.max(0, frame - slot) / 16;
        at(x, faceY, 0, () => discharge(path, t));
      },
    };
  }
}

// Short, finite ignition pulse. Both ends are shielded by the metal socket.
const strike = [
  0.02, 0.08, 0.51, 0.15, 0.37, 0.87, 0.94, 0.77, 0.71, 0.86, 1, 0.95, 0.9, 0.87, 0.82, 0.79, 0.78, 0.76, 0.75, 0.74,
  0.72, 0.71, 0.7, 0.7, 0.7,
];
function light(frame: number) {
  const level = strike[frame] ?? 0.7;
  c.save();
  c.globalAlpha = level;
  c.globalCompositeOperation = 'lighter';
  at(240, 106, 0, () => {
    c.scale(1, 0.32);
    disc(0, 0, 119, radial(0, 0, 119, '#0084ff85', '#005eff52', '#0037ff00'));
  });
  shine('#008bff', 13);
  box(155, 91, 170, 31, 11, grad(0, 91, 0, 122, '#062b7311', '#178ef4', '#409aff', '#0450b6', '#0026750e'));
  clearShadow();
  c.restore();

  c.save();
  c.globalAlpha = Math.min(1, level * 1.35);
  box(
    156,
    91,
    168,
    30,
    12,
    grad(0, 91, 0, 121, '#0244ad00', '#008cfe8e', '#5cf0ffe8', '#a6f5ff', '#59e2ffed', '#008ff49b', '#002a8b00'),
  );
  c.globalCompositeOperation = 'lighter';
  at(240, 106, 0, () => {
    c.scale(1, 0.1);
    disc(0, 0, 83, radial(0, 0, 83, '#d1ffffb0', '#62faffac', '#2ec8ff22', '#08c0ff00'));
  });
  for (const side of [-1, 1]) {
    at(240, 106, 0, () => {
      c.scale(side, 1);
      box(65, -13, 22, 26, 6, grad(65, 0, 87, 0, '#0061ff00', '#007affc0', '#32bcff24'));
      line(85, -9, 85, 9, '#20a7ff7c', 1);
      line(92, -8, 92, 7, '#4e8bd45d', 1);
    });
  }
  curves('M163 99 Q168 94 174 95 L223 97', '#99dcffa2', 1.45);
  curves('M182 118 L293 118 Q311 118 316 115', '#2492ff86', 1.25);
  const rand = rng(817);
  for (let i = 0; i < 190; i++) {
    const x = 159 + rand() * 162,
      y = 94 + rand() * 24;
    line(x, y, x + rand() ** 3 * 3, y + 0.45, '#bcf7ff6b', 0.42);
  }
  c.restore();
}

function needle() {
  shine('#020202', 2, 1.3, 1.7);
  poly(
    [239.2, 337, 240.8, 337, 242.2, 396, 237.8, 396],
    grad(0, 337, 0, 397, '#fffada', '#ffbf80', '#ea522d', '#a72311'),
  );
  clearShadow();
  line(240, 338, 240, 361, '#ffefe1', 1.3);
}

// A light shadow from the wire mesh crosses the discharge in front of the glass.
function crystal() {
  // The actual rivet stays on top of the moving needle.
  c.save();
  c.beginPath();
  c.arc(240, 397, 9.3, 0, 2 * Math.PI);
  c.clip();
  c.drawImage(housing, 0, 0, 480, 480);
  c.restore();
  for (const x of centers) {
    at(x, faceY, 0, () => {
      for (let j = -5; j <= 5; j++) line(j * 6, -57, j * 6, 57, '#1c0b0444', 0.72);
      for (let j = -9; j <= 9; j++) line(-34, j * 6, 34, j * 6, '#11090051', 0.7);
      curves('M-37 -33 Q-38 12 -36 38', '#fa591b24', 1.2);
      curves('M18 72 Q32 71 35 50', '#ffc58340', 1.2);
    });
  }
}

export const art = {
  chassis,
  charge: { pivot: [240, 397], draw: needle },
  tube: { frames: strike.length, draw: light, crop: [98, 46, 284, 120] },
  ...numbers,
  crystal,
  separator() {
    for (const y of [228, 252]) disc(240, y, 3.8, '#945e2e');
  },
} satisfies FaceArt['art'];

const night: BitmapFontArt = {
  cell: [76, 118],
  chars: '0123456789',
  draw(ch) {
    c.translate(38, 59);
    round();
    curves(wires[Number(ch)] as string, '#bd7940', 4.9);
  },
};

export const fonts = { night };
