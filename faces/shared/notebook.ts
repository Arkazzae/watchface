import type { BitmapFontArt } from '@watchface/render';
import { at, box, c, disc, grad, grit, line, rng } from '@watchface/render/paint';

export const ink = '#111d60';
export const paper = '#fff6e3';
export const vermilion = '#fa4422';
export const tangerine = '#ff9100';
// Faint margins and unevenly inked blue ruling.
export function notebook(grid: boolean) {
  c.fillStyle = grad(0, 0, 350, 480, '#f8eaca', '#fffbed', paper, '#f1e7d2');
  c.fillRect(0, 0, 480, 480);
  const step = grid ? 24 : 31;
  for (let y = grid ? 7 : 13; y < 480; y += step) {
    line(0, y, 480, y - 0.5, '#719fc490', 1.25);
    if (grid) line(y, 0, y + 0.8, 480, '#6298ce73', 1.05);
  }
  line(77, 0, 79, 480, '#ff746483', 2.2);
  line(81, 0, 82, 480, '#f8757059', 1);
  const rand = rng(14);
  for (let i = 0; i < 1000; i++) disc(rand() * 480, rand() * 480, 0.25 + rand() * 0.65, '#853b211c');
  grit(0.13, 480, 'multiply');
  c.lineJoin = 'round';
  c.lineCap = 'round';
}
export function marker(x: number, y: number, w: number, h: number, color: string) {
  const rand = rng(7);
  at(x, y, -4, () => {
    c.globalAlpha = 0.6;
    c.lineCap = 'square';
    for (let i = 0; i < 8; i++) {
      const k = (i * h) / 8;
      line(-w / 2 + rand() * 12, k - h / 2, w / 2 - rand() * 12, k - h / 2, color, h / 6);
    }
  });
}
// The same inked diagonals are clipped to individual block figures and the rocket fins.
export function hatch(path: Path2D, color: string, width = 2, spacing = 4) {
  c.save();
  c.clip(path, 'evenodd');
  c.fillStyle = `${color}40`;
  c.fill(path, 'evenodd');
  const rand = rng(456);
  c.lineCap = 'round';
  for (let i = -125; i < 203; i += spacing) {
    line(i - 68, 156, i + 116, -32, color, width + 0.9 * rand());
    line(i - 69, 156, i + 118, -32, `${color}99`, 0.95);
  }
  c.restore();
  c.strokeStyle = color;
  c.lineWidth = 1.9;
  c.stroke(path);
}
const paths = [
  'M14 1H54L67 14V98L53 112H14L1 99V14ZM20 21V92H47V21Z',
  'M27 1H47V92H64V112H4V92H27V24L6 36V15Z',
  'M1 1H53L67 14V52L22 91H67V112H1V83L47 43V21H1Z',
  'M2 1H54L67 14V45L56 56L67 67V99L54 112H1V92H47V66H16V46H47V21H2Z',
  'M24 1H46L22 64H45V36H64V64H68V84H64V112H45V84H1V62Z',
  'M1 1H66V21H20V43H53L67 57V99L54 112H1V92H47V63H1Z',
  'M14 1H65V21H20V43H53L67 57V99L54 112H14L1 99V14ZM20 63V92H47V63Z',
  'M1 1H67V22L32 112H9L45 22H1Z',
  'M14 1H54L67 14V45L56 56L67 67V99L54 112H14L1 99V67L12 56L1 45V14ZM20 21V46H47V21ZM20 66V92H47V66Z',
  'M14 1H54L67 14V99L54 112H3V92H47V69H14L1 55V14ZM20 21V49H47V21Z',
];
export function scribble(shadow: boolean, ambient = false): BitmapFontArt {
  const width = shadow ? 92 : 80,
    height = shadow ? 143 : 128;
  return {
    cell: [width, height],
    chars: '0123456789',
    draw(ch) {
      const path = new Path2D(paths[Number(ch)] ?? '');
      c.save();
      c.translate(5, 5);
      c.scale((width - 16) / 68, (height - 16) / 113);
      if (ambient) {
        c.strokeStyle = '#9fafd2';
        c.lineWidth = 2;
        c.stroke(path);
      } else {
        if (shadow) at(5, 6, 0, () => hatch(path, vermilion, 2.4));
        c.fillStyle = paper;
        c.fill(path, 'evenodd');
        hatch(path, ink, shadow ? 1.65 : 1.75, shadow ? 4.7 : 4.3);
        c.translate(1, -1);
        c.strokeStyle = '#091860';
        c.lineWidth = 0.85;
        c.stroke(path);
      }
      c.restore();
    },
  };
}
export function battery(x: number, y: number, units: number, color: string) {
  box(x - 27, y - 13, 54, 26, 4, paper, ink, 3);
  box(x + 27, y - 4, 5, 8, 2, ink);
  for (let j = 0; j < units; j++) box(x - 23 + j * 9.5, y - 9, 7.3, 18, 1, color);
}
export function heart(x: number, y: number, k: number, color: string) {
  at(x, y, 0, () => {
    c.scale(k, k);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const p = new Path2D('M0 17L-17 1C-30 -14 -11 -28 0 -12C13 -30 29 -12 17 1Z');
    c.lineWidth = 4;
    c.strokeStyle = color;
    c.stroke(p);
    c.translate(-1, 1);
    c.lineWidth = 1;
    c.stroke(p);
  });
}
