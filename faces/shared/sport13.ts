import type { ArtEntry, BitmapFontArt } from '@watchface/render';
import { at, box, c, curves, disc, grad, line, type Paint, poly, tech } from '@watchface/render/paint';
import { ambientDigits } from './ambient.ts';

export const white = '#fbfcfc';
export const red = '#ff243e';

interface Style {
  width: number;
  height: number;
  slant?: number;
  cut?: 'square' | 'speed' | 'slim' | 'round';
}

// Draw the counters independently of the outer corners. Hard chamfers suit race
// numbers, while compact, rounded counters keep the slanted dials legible.
function figure(ch: string, cut: Style['cut']) {
  const slim = cut === 'slim';
  const rounded = cut === 'speed' || slim;
  const stem = slim ? 16 : 27;
  const end = 88 - stem;
  const bar = slim ? 14 : 22;
  const toe = 120 - bar;
  const shoulder = slim ? 53 : 49;
  const hip = slim ? 67 : 71;
  const inner = (t: number, b: number) =>
    rounded
      ? `M${stem + 4} ${t}H${end - 4}q4 0 4 4V${b - 4}q0 4 -4 4H${stem + 4}q-4 0 -4 -4V${t + 4}q0 -4 4 -4Z`
      : `M${stem} ${t}H${end}V${b}H${stem}Z`;
  const corners = {
    tl: rounded ? 'M0 17Q0 0 17 0' : 'M0 16L16 0',
    tr: rounded ? 'H71Q88 0 88 17' : 'H72L88 16',
    br: rounded ? 'V103Q88 120 71 120' : 'V104L72 120',
    bl: rounded ? 'H17Q0 120 0 103' : 'H16L0 104',
  };
  const { tl, tr, br, bl } = corners;
  const waistRight = rounded ? 'V42Q88 55 74 60Q88 65 88 78' : 'V48L75 60L88 72';
  const waistLeft = rounded ? 'V78Q0 65 14 60Q0 55 0 42' : 'V72L13 60L0 48';
  switch (ch) {
    case '0':
      return `${tl}${tr}${br}${bl}Z${inner(bar, toe)}`;
    case '1':
      return cut === 'speed'
        ? 'M8 20L40 0H69V120H36V31L8 44Z'
        : `M4 20L35 0H${end}V${toe}H82V120H5V${toe}H${end - stem}V${slim ? 18 : 32}L4 ${slim ? 37 : 47}Z`;
    case '2':
      return `${tl}${tr}V53L${stem} ${toe - 6}V${toe}H88V120H0V${toe - 22}L${end} 42V${bar}H${stem}V37H0Z`;
    case '3':
      return `M0 0${tr}${waistRight}${br}H0V${toe}H${end}V${hip}H15V${shoulder}H${end}V${bar}H0Z`;
    case '4':
      return `M31 0H${31 + stem}L${stem} 69H${end - 10}V37H78V69H88V${69 + bar}H78V120H${end - 10}V${69 + bar}H0V68Z`;
    case '5':
      return `M0 0H88V${bar}H${stem}V${shoulder}H72L88 ${shoulder + 16}${br}H0V${toe}H${end}V${hip}H0Z`;
    case '6':
      return `${tl}H82V${bar}H${stem}V${shoulder}H72L88 ${shoulder + 16}${br}${bl}Z${inner(hip, toe)}`;
    case '7':
      return `M0 0H88V${bar}L52 120H${52 - stem}L${end} ${bar}H0Z`;
    case '8':
      return `${tl}${tr}${waistRight}${br}${bl}${waistLeft}Z${inner(bar, shoulder)}${inner(hip, toe)}`;
    default:
      return `${tl}${tr}${br}H5V${toe}H${end}V${hip}H16L0 ${hip - 16}Z${inner(bar, shoulder)}`;
  }
}

function numerals({ width, height, slant = 0, cut = 'square' }: Style, ink: string): BitmapFontArt {
  const w = Math.ceil((width + slant * height) / 2) * 2 + 6;
  return {
    cell: [w, height + 6],
    chars: '0123456789',
    draw(ch) {
      c.translate(w / 2, height / 2 + 3);
      c.transform(1, 0, -slant, 1, 0, 0);
      c.lineJoin = 'round';
      c.strokeStyle = ink;
      c.fillStyle = ink;
      if (cut === 'round') {
        c.font = `700 144px ${tech}`;
        c.textBaseline = 'alphabetic';
        const m = c.measureText(ch);
        const weight = 7;
        c.scale(
          (width * (ch === '1' ? 0.68 : 1)) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight + weight),
          height / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + weight),
        );
        const x = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
        const y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
        c.lineWidth = weight;
        c.strokeText(ch, x, y);
        c.fillText(ch, x, y);
        return;
      }
      c.scale(width / 88, height / 120);
      c.translate(-44, -60);
      const path = new Path2D(figure(ch, cut));
      c.fill(path, 'evenodd');
    },
  };
}

export function clock(style: Style, accent?: string) {
  const { width, height, slant, cut } = style;
  const dim = (color: string) =>
    ambientDigits(
      cut === 'round' || cut === 'speed' ? 'soft' : 'track',
      Math.round(width * 0.87),
      Math.round(height * 0.9),
      color,
      slant,
      cut === 'slim' || width > 100 ? 10 : 12,
    );
  const basic = { hours: numerals(style, white), dim: dim('#c5cbcd') };
  if (!accent) return basic;
  return { ...basic, minutes: numerals(style, accent), dim_minutes: dim(`${accent}db`) };
}

export function colon(y: number, gap: number, size: number, slant = 0) {
  at(240, y, 0, () => {
    c.transform(1, 0, -slant, 1, 0, 0);
    for (const dy of [-gap, gap]) {
      box(-size / 2, dy - size / 2, size, size, 0, white);
    }
  });
}

export function heartbeat(x: number, y: number, width: number, ink = red, hollow = false): ArtEntry {
  return {
    frames: 6,
    draw(frame) {
      at(x, y, 0, () => {
        const k = (width / 40) * (1 + frame * 0.028);
        c.scale(k, k);
        c.lineJoin = 'round';
        curves('M0 17L-15 3C-28-10-10-25 0-13C10-25 28-10 15 3Z', hollow ? ink : null, 4, hollow ? null : ink);
      });
    },
  };
}

export function footprints(x: number, y: number, h: number, ink: Paint) {
  at(x, y, 0, () => {
    c.scale(h / 37, h / 37);
    for (const dir of [-1, 1]) {
      at(dir * 8, -dir * 4, dir * 12, () => {
        curves('M-6 3Q-11-15 0-15Q11-15 6 3ZM-5 6H5Q6 14 0 14Q-6 14 -5 6Z', null, 0, ink);
      });
    }
  });
}

export function battery(x: number, y: number, w: number, ink: Paint) {
  return {
    frames: 6,
    draw(frame: number) {
      at(x, y, 0, () => {
        c.scale(w / 54, w / 54);
        box(-26, -13, 46, 26, 4, null, ink, 3);
        box(23, -6, 4, 12, 1, ink);
        if (frame) box(-22, -9, frame * 7.6, 18, 1, ink);
      });
    },
  };
}

// A short reflection moves along a path. Endpoints are fully transparent
// so the loop can pause without leaving a static highlight.
export function chase(x: number, y: number, X: number, Y: number, phase: number, ink: string) {
  const beam = grad(x, y, X, Y, '#ffffff00', [0.42, ink], [0.7, white], '#ffffff00');
  c.globalAlpha = Math.min(1, Math.max(0, 6 * Math.min(phase, 1 - phase)));
  return beam;
}

export function stopwatch(x: number, y: number, h: number, ink: Paint) {
  at(x, y, 0, () => {
    c.scale(h / 50, h / 50);
    disc(0, 3, 19, null, ink, 4.6);
    box(-6, -25, 12, 5, 1, ink);
    line(0, -21, 0, -16, ink, 5);
    line(14, -11, 19, -16, ink, 5);
    c.lineCap = 'round';
    line(0, 3, 0, -9, ink, 4);
  });
}

export function bolt(x: number, y: number, h: number, ink: Paint) {
  at(x, y, 0, () => {
    c.scale(h / 36, h / 36);
    poly([-3, -18, 11, -18, 2, -3, 11, -3, -9, 18, -4, 4, -13, 4], ink);
  });
}
