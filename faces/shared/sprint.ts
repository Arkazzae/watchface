import type { ArtEntry, BitmapFontArt, FaceArt } from '@watchface/render';
import { box, c, grad, label, line, type Paint, poly, tech } from '@watchface/render/paint';
import { etching } from './etching.ts';

const styles = {
  volt: { minutes: '#ccff00', start: '#0cdb7d', dim: '#20361f' },
  blaze: { minutes: '#ff4d25', start: '#ffcd30', dim: '#42201a' },
  frost: { minutes: '#00dcff', start: '#5974ff', dim: '#132e42' },
} as const;
type Style = (typeof styles)[keyof typeof styles];
const white = '#f7f9f8';
const rad = Math.PI / 180;
const slope = -0.213;
// Fixed advance, cropped corners and wide stems, like a race number.
const numbers = [
  'M20 0H63Q68 0 71 4L80 15Q83 18 83 23V117Q83 122 80 125L68 137Q65 140 60 140H20Q15 140 12 137L3 127Q0 124 0 119V22Q0 17 4 13L15 2Q17 0 20 0ZM32 25L27 30V115H51L56 110V25Z',
  'M34 0H62V116H80V140H4V116H34V34L4 51V23Z',
  'M20 0H64Q68 0 71 4L80 14Q83 17 83 22V54L28 102V115H83V140H0V91L55 43V25H32L27 30V44H0V21Q0 16 4 12L14 3Q17 0 20 0Z',
  'M0 0H62Q67 0 70 3L80 14Q83 17 83 21V56L69 69L83 82V119Q83 124 79 128L70 137Q67 140 62 140H0V115H50L55 110V86L51 82H15V57H51L55 53V29L51 25H0Z',
  'M34 0H63L27 78H46V43H72V78H84V102H72V140H45V102H0V75Z',
  'M0 0H83V25H27V54H63Q68 54 72 58L80 67Q83 70 83 75V119Q83 124 79 128L70 137Q67 140 62 140H0V115H51L56 110V84L51 79H0Z',
  'M19 0H80V25H32L27 30V54H63Q68 54 72 58L80 66Q83 69 83 73V119Q83 124 79 128L70 137Q67 140 62 140H20Q15 140 12 137L3 127Q0 124 0 119V21Q0 17 4 13L14 3Q17 0 19 0ZM27 79V110L32 115H51L56 110V84L51 79Z',
  'M0 0H83V28L44 140H14L54 25H0Z',
  'M19 0H63Q68 0 71 4L80 13Q83 16 83 20V56L70 69L83 82V119Q83 124 79 128L70 137Q67 140 62 140H20Q15 140 12 137L3 127Q0 124 0 119V82L13 69L0 56V21Q0 17 4 13L14 3Q17 0 19 0ZM32 24L27 29V53L32 58H51L56 53V29L51 24ZM32 81L27 86V111L32 116H51L56 111V86L51 81Z',
  'M20 0H63Q68 0 71 4L80 15Q83 18 83 23V119Q83 124 79 128L70 137Q67 140 62 140H2V115H51L56 110V86H20Q15 86 12 83L3 73Q0 70 0 65V22Q0 17 4 13L15 2Q17 0 20 0ZM32 25L27 30V56L32 61H56V30L51 25Z',
];

function numerals(ink: string, ambient: boolean): BitmapFontArt {
  // The strokes reach into neighbouring cells, but the figures themselves never overlap.
  return {
    cell: [120, 146],
    chars: '0123456789',
    draw(ch) {
      const shape = new Path2D(numbers[Number(ch)] as string);
      c.translate(18, 73);
      c.transform(1, 0, slope, 1, 0, 0);
      c.translate(0, -70);
      if (ambient) {
        c.strokeStyle = ink;
        c.lineWidth = 2.5;
        c.stroke(shape);
      } else {
        c.fillStyle = ink;
        c.fill(shape, 'evenodd');
      }
    },
  };
}

function readings(large: boolean): BitmapFontArt {
  const width = large ? 32 : 22;
  const height = large ? 58 : 40;
  return {
    cell: [width, height],
    chars: large ? '0123456789' : '0123456789-%',
    draw(ch) {
      c.translate(width / 2, height / 2);
      c.transform(1, 0, -0.14, 1, 0, 0);
      label(ch, 0, large ? 2 : 1.5, large ? 60 : 41, white, 700, tech, 0, large ? 26 : 18);
    },
  };
}

function colon(ambient: boolean) {
  c.save();
  c.translate(240, 233);
  c.transform(1, 0, slope, 1, 0, 0);
  for (const y of [-35, 15]) {
    c.fillStyle = white;
    c.fillRect(-9, y, 18, 20);
    if (ambient) {
      c.fillStyle = '#000';
      c.fillRect(-6.5, y + 2.5, 13, 15);
    }
  }
  c.restore();
}

// Offset the inner endpoints to echo the slant of the numbers.
function stripe(start: number, end: number, outer: number, inner: number, slant: number, ink: Paint) {
  const from = (start - 90) * rad,
    to = (end - 90) * rad;
  c.beginPath();
  c.arc(240, 240, outer, from, to);
  c.arc(240, 240, inner, to + slant * rad, from + slant * rad, true);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
}

function track(style: Style) {
  colon(false);
  line(222, 92, 213, 130, '#414645', 3);
  stripe(65, 66.25, 229, 199, -4.7, style.minutes);
  for (const sign of [-1, 1]) {
    c.save();
    if (sign === -1) {
      c.translate(480, 0);
      c.scale(-1, 1);
    }
    stripe(114, 146, 229, 210, -2.5, style.start);
    stripe(148, 154, 229, 210, -2.5, style.minutes);
    stripe(156, 161, 229, 210, -2.5, style.minutes);
    c.restore();
  }
}

function progress(style: Style, count: number) {
  const ink = grad(36, 0, 441, 0, style.start, [0.83, style.minutes], style.minutes);
  for (let i = 0; i < 11; i++) {
    const a = -64 + i * 11.7;
    stripe(a, a + 10.2, 229, 199, -4.7, i < count ? ink : style.dim);
  }
}

// A translucent sheen can travel over every step count using the same frames.
function sweep(frame: number) {
  for (let i = 0; i < 11; i++) {
    const distance = Math.abs(frame / 3 - i - 1);
    if (distance >= 1.25) continue;
    const a = -64 + i * 11.7;
    c.globalAlpha = 0.22 * (1 - distance / 1.25);
    stripe(a, a + 10.2, 229, 199, -4.7, white);
  }
}

function heart(style: Style, frame: number) {
  c.translate(126, 111);
  const scale = 0.87 + 0.016 * frame;
  c.scale(scale, scale);
  c.fillStyle = style.minutes;
  c.fill(new Path2D('M0 15L-14 1C-24 -10 -10 -22 0 -12C10 -22 24 -10 14 1Z'));
}

function battery(style: Style, frame: number) {
  c.translate(250, 111);
  c.transform(1, 0, -0.14, 1, 0, 0);
  box(-16, -9, 29, 18, 3, null, style.start, 3.3);
  box(16, -4, 3.5, 8, 1, style.start);
  if (frame > 0) box(-12, -5, frame * 5.25, 10, 1, style.start);
}

function shoe(ink: string) {
  c.fillStyle = ink;
  c.fill(
    new Path2D(
      'M-25 7L-18 -14Q-10 -6 -3 -12L4 -16L9 -10L5 -6L8 -4L13 -7L17 -3L13 0L16 2L21 0Q28 2 28 7ZM-26 10H27Q23 16 15 16H-5L-10 13L-14 16H-28Z',
    ),
  );
}

function flag(style: Style) {
  c.transform(1, 0, -0.2, 1, 0, 0);
  line(-14, 19, -14, -18, style.minutes, 3.7);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      c.fillStyle = (i + j) % 2 ? style.dim : style.minutes;
      c.fillRect(-12 + i * 8, -17 + j * 8, 8, 8);
    }
}

function ease(v: number) {
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
}

// WFF runs a single sequence per tap. Leave the live step total and goal
// underneath, covering only the goal at rest and both during the wipe.
function finish(style: Style, caption: string): ArtEntry {
  return {
    crop: [105, 160, 270, 268],
    frames: 65,
    draw(frame) {
      const t = ease(Math.min(frame, 64 - frame) / 9);
      const wipe = ease(1 - Math.abs(t - 0.5) * 2);
      c.fillStyle = '#000';
      c.globalAlpha = 1 - ease((t - 0.53) / 0.47);
      c.fillRect(143, 389, 194, 38);
      c.globalAlpha = wipe;
      c.fillRect(171, 321, 182, 68);
      c.save();
      c.globalAlpha = ease((0.47 - t) / 0.47);
      c.translate(240 - 48 * t, 410);
      c.transform(1, 0, -0.13, 1, 0, 0);
      label(caption, 0, 0, 23, '#c0c6c6', 700, tech, 2.4);
      c.restore();
      c.save();
      c.globalAlpha = 1 - wipe;
      c.translate(147, 359);
      if (t > 0.5) flag(style);
      else shoe(style.minutes);
      c.restore();
      c.globalAlpha = wipe;
      c.translate(240 + (0.5 - t) * 139, 364);
      for (let i = -1; i <= 1; i++) {
        const x = i * 33;
        poly([x - 2, -21, x + 18, -21, x + 2, 21, x - 18, 21], i < 0 ? style.start : i > 0 ? white : style.minutes);
      }
    },
  };
}

function ambient(style: Style) {
  colon(true);
  stripe(-43, -14, 204, 201, -0.6, style.start);
  stripe(14, 43, 204, 201, -0.6, style.start);
  stripe(152, 178, 204, 201, -0.6, style.minutes);
  stripe(182, 208, 204, 201, -0.6, style.minutes);
}

export function sprint(color: keyof typeof styles): FaceArt {
  const style = styles[color];
  return {
    art: {
      etch: etching([
        style.minutes,
        'M165 376 H209 L231 356 M179 392 H216 L235 373 M242 373 L259 391 H296 M250 356 L269 376 H315',
        2.8,
      ]),
      track: () => track(style),
      progress: { frames: 12, draw: (frame) => progress(style, frame) },
      sweep: { frames: 38, draw: sweep },
      heart: { frames: 5, draw: (frame) => heart(style, frame) },
      battery: { frames: 5, draw: (frame) => battery(style, frame) },
      finishEn: finish(style, 'STEPS'),
      finishPl: finish(style, 'KROKI'),
      ambient: () => ambient(style),
    },
    fonts: {
      hours: numerals(white, false),
      minutes: numerals(style.minutes, false),
      dimhours: numerals(white, true),
      dimminutes: numerals(style.minutes, true),
      readings: readings(false),
      steps: readings(true),
    },
  };
}
