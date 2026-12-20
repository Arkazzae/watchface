import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { at, box, c, cone, disc, draw, ff, grad, poly, rng, TAU, tech } from '@watchface/render/paint';
import { etching } from './etching.ts';

const styles = {
  stereo: {
    paper: ['#fff1c8', '#f8dfaf', '#e3c18a'],
    ink: '#211d1a',
    accent: '#f45635',
    stripes: ['#ffbd30', '#ff7928', '#f44327', '#ae2427'],
    shell: '#262525',
    hub: '#fff1d2',
    tape: '#453128',
    led: '#ffdd97',
  },
  mint: {
    paper: ['#d4fff4', '#8bf0d0', '#66bdb4'],
    ink: '#101e3c',
    accent: '#495be2',
    stripes: ['#63d6ff', '#4992ff', '#495be2', '#342891'],
    shell: '#16243e',
    hub: '#d2ffef',
    tape: '#243655',
    led: '#8bf0d0',
  },
  chrome: {
    paper: ['#44484b', '#2d3034', '#1f2226'],
    ink: '#f4f4ee',
    accent: '#ddff48',
    stripes: ['#eef892', '#ddff48', '#b6dd13', '#7e990f'],
    shell: '#161819',
    hub: '#e3e7e8',
    tape: '#343638',
    led: '#ddff48',
  },
} as const;

type Tape = (typeof styles)[keyof typeof styles];
const reels = [127, 353];

function caption(x: number, y: number, txt: string, size: number, color: string, font = tech) {
  c.font = `700 ${size}px ${font}`;
  c.textAlign = 'center';
  c.fillStyle = color;
  c.fillText(txt, x, y);
}

function grain() {
  const random = rng(271828);
  const img = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (random() - 0.5) * 21;
    for (let j = i; j < i + 3; j++) img.data[j] = (img.data[j] as number) + n;
  }
  c.putImageData(img, 0, 0);
}

function screw(x: number, y: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  disc(0, 0, 13, grad(0, -13, 0, 13, '#040404', '#636362'));
  disc(0, 0, 11, '#090a09');
  disc(0, 0, 9, grad(-8, -6, 9, 6, '#7c7d7a', '#eee8da', '#636260', '#b5b4aa'));
  disc(0, 0, 7, grad(5, 6, -6, -5, '#51534e', '#a49e93', '#e0e0d7'));
  for (let j = 0; j < 2; j++) {
    box(-5, -1.7, 10, 3.8, 0.5, '#ddd8c9');
    box(-5, -2, 10, 3.6, 0.5, '#171613');
    c.rotate(Math.PI / 2);
  }
  c.restore();
}
function background(p: Tape) {
  c.fillStyle = grad(0, 0, 480, 480, '#444443', p.shell, '#101112', p.shell);
  c.fillRect(0, 0, 480, 480);
  for (let y = 1; y < 480; y += 5) {
    c.fillStyle = '#0007';
    c.fillRect(0, y, 480, 2.4);
    c.fillStyle = '#ffffff1a';
    c.fillRect(0, y + 2.5, 480, 1);
  }
  box(-10, 47, 500, 340, 9, '#ffffff2a');
  box(-10, 47, 500, 337, 9, '#070708');
  box(-10, 51, 500, 329, 9, p.shell);
  box(-10, 55, 500, 320, 8, grad(40, 52, 290, 395, ...p.paper));
  c.fillStyle = '#fff4';
  c.fillRect(0, 55, 480, 1.5);
  // Stripes climb across the label behind the cut-out.
  for (let i = 0; i < 4; i++) {
    const y = 232 + i * 22,
      z = 99 + i * 22;
    poly(
      [0, y, 332, y, 465, z, 480, z, 480, z + 22.5, 465, z + 22.5, 332, y + 22.5, 0, y + 22.5],
      p.stripes[i] as string,
    );
  }
  // Sloping lower edge of the moulded cassette.
  poly([86, 493, 137, 402, 343, 402, 394, 493], '#050607');
  poly([89, 493, 139, 404, 341, 404, 391, 493], '#565655');
  poly([92, 493, 141, 407, 339, 407, 388, 493], grad(132, 410, 330, 480, '#363737', p.shell, '#111213'));
  screw(240, 429, 0.46);
  for (const x of [165, 315]) {
    disc(x, 440, 13, '#ffffff2e');
    disc(x, 439, 13, '#090a0b');
    disc(x, 442, 10, p.shell);
    disc(x, 440, 8, '#060607');
  }
  // Window, with a bevel catching light from the upper left.
  box(49, 194, 382, 135, 67, grad(240, 194, 240, 329, '#050505', '#221f1b', '#fffa'));
  box(51, 196, 378, 131, 65, grad(240, 196, 240, 327, '#767471', '#151514', '#060708'));
  box(54, 199, 372, 125, 62, grad(225, 199, 220, 324, '#050606', '#282929', '#0d0e0e'));
  c.save();
  c.clip();
  for (const [x, r] of [
    [127, 92],
    [353, 86],
  ] as const) {
    const g = cone(x, 261, -0.2, '#0e0d0d', p.tape, '#161516', '#0e0e0e', p.tape, '#0e0d0d');
    disc(x, 261, r + 1, '#060506');
    disc(x, 261, r, g);
    for (let i = 59; i < r; i += 1.35) disc(x, 261, i, null, '#0006', 0.72);
    for (let i = 61; i < r; i += 5.5) disc(x, 261, i, null, '#ffffff29', 0.85);
    disc(x, 261, 55, null, '#000', 6);
  }
  c.fillStyle = grad(240, 199, 240, 250, '#0009', '#0000');
  c.fillRect(0, 199, 480, 51);
  poly([100, 199, 229, 199, 171, 324, 44, 324], '#fff1');
  poly([237, 199, 271, 199, 213, 324, 179, 324], '#fff1');
  c.restore();
  for (let i = -6; i <= 6; i++) {
    c.fillStyle = i % 3 ? '#fff7' : '#fff9';
    c.fillRect(239 + i * 6, 295, 2, i % 3 ? 5 : 10);
  }
  box(199, 232, 82, 57, 7, grad(240, 232, 240, 289, '#000', '#3c3934', '#77746d'));
  box(200, 233, 80, 54, 6, '#070809');
  for (const x of [203, 241]) {
    box(x, 236, 36, 49, 3, grad(x, 236, x, 285, '#222326', '#353638', '#1c1c1e'));
  }
  grain();
  colon(p);
  poly([233, 208, 233, 225, 247, 216.5], p.accent);
  box(78, 334, 39, 34, 4, p.ink);
  caption(97, 362, 'A', 32, p.paper[1], ff);
  box(229, 340, 32, 20, 3, p.ink);
  box(232, 343, 26, 14, 1, p.paper[1]);
  box(262, 346, 3, 8, 1, p.ink);
  c.save();
  c.transform(1, 0, -0.15, 1, 0, 0);
  caption(424, 363, 'C60', 35, p.ink);
  c.restore();
}
function wheel(p: Tape) {
  disc(0, 0, 55, '#0c0c0c');
  disc(0, 0, 53, p.hub);
  disc(0, 0, 51, null, '#0006', 1);
  disc(0, 0, 48, '#0003');
  for (let i = 0; i < 6; i++) {
    box(-3, -50, 6, 20, 1, p.hub);
    c.beginPath();
    c.arc(0, 0, 43.5, 0.115, 0.925);
    c.strokeStyle = '#0004';
    c.lineWidth = 6;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 42, 0.115, 0.925);
    c.strokeStyle = i === 0 ? p.accent : '#0009';
    c.lineWidth = 5.5;
    c.stroke();
    c.rotate(TAU / 6);
  }
  disc(0, 0, 38, p.hub);
  disc(0, 0, 36, null, '#0003', 1.5);
  disc(0, 0, 34, null, '#fff9', 1.2);
  disc(0, 0, 30, '#000a');
  disc(0, 0, 28, '#0c0c0d');
  for (let i = 0; i < 6; i++) {
    box(-6, -32, 12, 13, 1.3, '#635e54');
    box(-5.7, -32, 11.4, 11, 1.2, p.hub);
    c.rotate(TAU / 6);
  }
}
const glyphs = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
const paths = [
  [2, 6, 8, 0, 53, 0, 59, 6, 49, 16, 12, 16],
  [60, 8, 61, 9, 61, 48, 54, 55, 44, 47, 44, 24],
  [54, 57, 61, 64, 61, 103, 60, 104, 44, 88, 44, 65],
  [2, 106, 12, 96, 49, 96, 59, 106, 53, 112, 8, 112],
  [1, 104, 0, 103, 0, 64, 7, 57, 17, 65, 17, 88],
  [1, 8, 17, 24, 17, 47, 7, 55, 0, 48, 0, 9],
  [10, 56, 19, 48, 42, 48, 51, 56, 42, 64, 19, 64],
];

function numerals(p: Tape, ambient: boolean): BitmapFontArt {
  return {
    cell: [76, 118],
    chars: '0123456789',
    draw(ch) {
      const on = glyphs[Number(ch)] as string;
      c.translate(8, 59);
      c.transform(1, 0, -0.093, 1, 0, 0);
      c.translate(0, -56);
      paths.forEach((path, index) => {
        const lit = on.includes('abcdefg'.charAt(index));
        if (ambient) {
          if (lit) poly(path, null, p.hub, 1.75);
        } else poly(path, lit ? p.ink : '#0000000c');
      });
    },
  };
}

function colon(p: Tape) {
  c.save();
  c.translate(240, 124);
  c.transform(1, 0, -0.093, 1, 0, 0);
  for (const y of [-25, 11]) box(-8, y, 16, 17, 2, p.accent);
  c.restore();
}

function ambient(p: Tape) {
  colon(p);
  box(51, 196, 378, 131, 65, null, '#555', 2);
  for (const x of reels) {
    disc(x, 261, 46, null, '#555', 2);
    c.save();
    c.translate(x, 261);
    c.rotate(x * 0.01);
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      c.arc(0, 0, 28, 0.2, TAU / 6 - 0.2);
      c.rotate(TAU / 6);
      c.lineTo(20, -5);
      c.lineTo(20, 5);
    }
    c.closePath();
    draw(null, '#828282', 2);
    c.restore();
  }
  poly([232, 250, 232, 272, 251, 261], p.accent);
}

// Each seconds drum has one still and three transition frames per numeral.
// The tens drum flips only as the units drum rolls through nine.
function drum(p: Tape, x: number, digits: number) {
  return {
    frames: digits * 4,
    draw(frame: number) {
      const before = Math.floor(frame / 4),
        phase = frame % 4;
      const after = (before + 1) % digits;
      function half(top: boolean, digit: number, scale = 1) {
        c.save();
        c.translate(x, 260);
        c.scale(1, scale);
        c.beginPath();
        c.rect(-18, top ? -24 : 0, 36, 24);
        c.clip();
        if (scale < 1) {
          c.fillStyle = top ? '#27292b' : '#303134';
          c.fillRect(-18, -24, 36, 48);
        }
        caption(0, 18, String(digit), 51, p.led);
        if (scale < 1) {
          c.fillStyle = '#0004';
          c.fillRect(-18, -24, 36, 48);
        }
        c.restore();
      }
      half(true, phase ? after : before);
      half(false, before);
      if (phase === 1) half(true, before, 0.62);
      if (phase === 3) half(false, after, 0.62);
      c.fillStyle = '#000a';
      c.fillRect(x - 19, 259, 38, 2);
    },
  };
}

// A tap triggers just one sequence in WFF. Crossfade both hubs together onto
// the moving hands because their starting angles depend on the time of day.
function fastForward(p: Tape, frame: number) {
  if (frame === 48) return;
  const u = (frame + 0.5) / 48;
  const turn = 360 * (1 - Math.cos(Math.PI * u));
  at(127, 261, 73 - turn - u * 108, () => wheel(p));
  at(353, 261, 327 - turn - u * 120, () => wheel(p));
  const fade = Math.min(1, u * 12, (1 - u) * 12);
  c.save();
  c.globalCompositeOperation = 'destination-in';
  c.globalAlpha = fade;
  c.fillRect(0, 0, 480, 480);
  c.restore();
  box(230, 206, 20, 21, 3, '#151616');
  for (const x of [226, 241]) poly([x, 208, x, 225, x + 14, 216.5], p.led);
}

export function kaseta(color: keyof typeof styles): FaceArt {
  const p = styles[color];
  return {
    art: {
      etch: etching([
        p.led,
        'M148 361 Q173 376 198 365 T244 377 T289 370 Q307 354 332 360 M223 367 C244 338 253 373 232 367',
        2.4,
      ]),
      shell: () => background(p),
      left: { pivot: [127, 261], draw: () => at(127, 261, 0, () => wheel(p)) },
      right: { pivot: [353, 261], draw: () => at(353, 261, 0, () => wheel(p)) },
      glass() {
        for (const x of reels) disc(x, 261, 51.5, null, grad(x - 30, 212, x + 34, 309, '#fff9', '#fff0', '#0006'), 3);
      },
      tens: drum(p, 221, 6),
      units: drum(p, 259, 10),
      wind: { frames: 49, draw: (frame) => fastForward(p, frame) },
      dimShell: () => ambient(p),
    },
    fonts: { dial: numerals(p, false), dim: numerals(p, true) },
  };
}
