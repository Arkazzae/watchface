import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { at, c, curves } from '@watchface/render/paint';
import { etching } from './etching.ts';

// Fixed advance, soft bends and square terminals, drawn on a 100 × 130 grid.
const digits = [
  'M49 0H51Q100 0 100 48V82Q100 130 51 130H49Q0 130 0 82V48Q0 0 49 0ZM50 29Q34 29 34 48V82Q34 101 50 101Q66 101 66 82V48Q66 29 50 29Z',
  'M13 25L47 2H75V100H98V128H9V100H41V42L13 58Z',
  'M1 47V43Q1 0 51 0C83 0 99 15 99 40C99 61 87 70 68 82L41 99H98V128H2V101Q2 85 23 72L55 52Q66 45 66 39Q66 28 51 28Q35 28 35 43V47Z',
  'M4 2H96V28L68 51Q100 55 100 87Q100 130 50 130Q0 130 0 89H33Q34 103 50 103Q67 103 67 88Q67 74 50 74H28V55L57 29H4Z',
  'M39 2H74L34 77H56V52L86 46V77H100V104H86V128H55V104H0V77Z',
  'M8 2H95V30H36L34 50Q42 43 59 43Q100 43 100 85Q100 130 50 130Q3 130 0 91H34Q37 103 51 103Q68 103 68 85Q68 68 51 68Q39 68 34 76L2 73Z',
  'M76 2L44 46Q49 43 60 43Q100 43 100 84Q100 130 50 130Q0 130 0 82Q0 61 16 34L38 2ZM50 68Q33 68 33 85Q33 103 50 103Q67 103 67 85Q67 68 50 68Z',
  'M1 2H99V30L49 128H10L62 32H1Z',
  'M50 0Q97 0 97 36Q97 54 81 62Q100 70 100 92Q100 130 50 130Q0 130 0 92Q0 70 19 62Q3 54 3 36Q3 0 50 0ZM50 25Q35 25 35 39Q35 52 50 52Q65 52 65 39Q65 25 50 25ZM50 76Q33 76 33 90Q33 104 50 104Q67 104 67 90Q67 76 50 76Z',
  'M24 128L56 84Q51 87 40 87Q0 87 0 46Q0 0 50 0Q100 0 100 48Q100 69 84 96L62 128ZM50 62Q67 62 67 45Q67 27 50 27Q33 27 33 45Q33 62 50 62Z',
];

const palettes = [
  ['#ff4549', '#ff6d28', '#ff9921', '#ffd628', '#ffde3d'],
  ['#465bff', '#218dff', '#11cbff', '#52ffe5', '#64ffdc'],
  ['#8620f3', '#bf34fc', '#ff3ed0', '#ff838e', '#ff92b7'],
] as const;
const shoe =
  'M-20 1h8l-1 3h-9zM-25 7h12l1 3h-15zM-3 -10L1 -12L5 -9L1 -5L3 -3L8 -7L11 -5L7 -1L10 1L14 -3Q18 0 23 1Q26 2 26 6H2L-10 3L-7 -6Q-3 -3 0 -7ZM-10 6L1 9H26Q25 13 20 13H0L-11 10Z';
const ivory = '#fff9ed';
function typeface(color: string, outline = false, short = false): BitmapFontArt {
  const height = short ? 106 : 130;
  return {
    cell: [124, height + 6],
    chars: '0123456789',
    draw(ch) {
      c.translate(62, 3);
      c.transform(1, 0, -0.12, height / 130, -42.2, 0);
      const shape = new Path2D(digits[Number(ch)] as string);
      if (outline) {
        c.strokeStyle = color;
        c.lineWidth = 2.4;
        c.stroke(shape);
      } else {
        c.fillStyle = color;
        c.fill(shape, 'evenodd');
      }
    },
  };
}

type Colours = (typeof palettes)[number];
// The outer pair of bends have complementary radii, so every lane takes the same distance.
function track(colors: Colours, mode: 'ambient' | 'active' | 'left' | 'right', progress = 0) {
  c.lineWidth = mode === 'ambient' ? 2 : 11;
  for (let i = 0; i < 4; i++) {
    if (mode === 'ambient' && (i === 0 || i === 3)) continue;
    const y = 219 + i * 14,
      r = 336 - y,
      R = y - 144;
    c.beginPath();
    c.moveTo(169 - r, 510);
    c.lineTo(169 - r, 336);
    c.arc(169, 336, r, Math.PI, 1.5 * Math.PI);
    c.lineTo(311, y);
    c.arc(311, 144, R, Math.PI / 2, 0, true);
    c.lineTo(311 + R, -30);
    c.strokeStyle = colors[i] as string;
    if (mode === 'left' || mode === 'right') {
      // Stagger the reflections, easing each one out at the edge of the opening.
      const offset = progress * 345 - 12 * Math.abs(i - 1);
      const start = mode === 'left' ? 35 + offset : 174 + (r * Math.PI) / 2 + 142 + offset;
      c.setLineDash([78, 980]);
      c.lineDashOffset = 78 - start;
      c.globalAlpha = Math.min(1, progress * 7, (1 - progress) * 5) * (i === 1 ? 0.93 : 0.67);
      c.strokeStyle = ivory;
    }
    c.stroke();
  }
}

function ease(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function wiraz(variant: 0 | 1 | 2): FaceArt {
  const p = palettes[variant],
    minute = p[4];
  return {
    art: {
      etch: etching([minute, 'M335 142 L342 115 H354 L347 142 Z M326 129 H359 M325 142 H360 L367 115 H331 Z', 2.1]),
      edge() {
        at(199, 438, 0, () => curves(shoe, null, 0, minute));
        // Leave room for live text under the touch-operated shutters.
        c.beginPath();
        c.rect(0, 0, 480, 480);
        c.rect(108, 210, 264, 60);
        c.clip('evenodd');
        track(p, 'active');
      },
      left: {
        frames: 40,
        draw(frame) {
          c.beginPath();
          c.rect(0, 270, 120, 210);
          c.rect(0, 210, 108, 60);
          c.clip();
          track(p, 'left', Math.min(1, frame / 19));
        },
      },
      right: {
        frames: 40,
        draw(frame) {
          c.beginPath();
          c.rect(360, 0, 120, 210);
          c.rect(372, 210, 108, 60);
          c.clip();
          track(p, 'right', Math.max(0, (frame - 20) / 19));
        },
      },
      gate: {
        frames: 61,
        draw(frame) {
          const open = ease(frame / 8) * ease((60 - frame) / 8);
          c.beginPath();
          c.rect(108, 210, 132 * (1 - open), 60);
          c.rect(240 + 132 * open, 210, 132 * (1 - open), 60);
          c.clip();
          c.fillStyle = '#000';
          c.fillRect(108, 210, 264, 60);
          track(p, 'active');
        },
      },
      dim() {
        c.globalAlpha = 0.6;
        track(p, 'ambient');
      },
    },
    fonts: {
      hours: typeface(ivory, false, true),
      minutes: typeface(minute),
      dimhours: typeface('#aaa9a1', true, true),
      dimminutes: typeface(minute, true),
    },
  };
}
