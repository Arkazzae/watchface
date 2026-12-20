// Mainspring's drawing, on one grid of 160 x 160 cells, each shown as 3 x 3 screen pixels.
// Every cell holds one entry of the palette, or nothing. Parts are drawn into a fresh grid each,
// so the face can stack them as separate pictures; nothing here uses the DOM.

export const N = 160;
/** The grid is shown at this scale. */
export const CELL = 3;

// 33 colours, one character each. Every pixel of the face is one of these.
export const PALETTE: Record<string, string> = {
  '0': '#000000', // true black
  '1': '#080a16', // night steel to moonlight
  '2': '#0f1630',
  '3': '#1a2448',
  '4': '#283a6c',
  '5': '#3e5a96',
  '6': '#6684c4',
  '7': '#a8c0ee',
  '8': '#2c130e', // copper to brass to lamp core
  '9': '#55261a',
  a: '#8a4122',
  b: '#c06a2c',
  c: '#e89c40',
  d: '#ffd070',
  e: '#fff3c4',
  f: '#b0203a', // coral sparks to white-hot
  g: '#ff5446',
  h: '#ff9e7a',
  i: '#fff8f0',
  j: '#14604e', // mint: good values only
  k: '#3ee0a8',
  l: '#c4ffe6',
  m: '#1c0c18', // ink outline
  n: '#3a1428', // rust
  o: '#6a2228',
  p: '#9a3a2a',
  q: '#c25a34',
  r: '#f2b088', // skin
  s: '#b8684a',
  t: '#123c4c', // coat
  u: '#1d6270',
  v: '#3a96a0',
  w: '#e8e0c8', // paper
};
export const KEYS = Object.keys(PALETTE);
const INDEX: Record<string, number> = Object.fromEntries(KEYS.map((k, i) => [k, i]));
/** A cell nothing was drawn in. */
export const CLEAR = 255;
const INK = INDEX.m as number;

export type Grid = Uint8Array;
export const grid = (): Grid => new Uint8Array(N * N).fill(CLEAR);

let B: Grid = grid();
/** Draws into `g` while `fn` runs. */
export function into(g: Grid, fn: () => void): Grid {
  const save = B;
  B = g;
  try {
    fn();
  } finally {
    B = save;
  }
  return g;
}

export const P = (x: number, y: number, k: string) => {
  x |= 0;
  y |= 0;
  if (x < 0 || y < 0 || x >= N || y >= N) return;
  B[y * N + x] = INDEX[k] as number;
};
const G = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : (B[y * N + x] as number));
/** Black or nothing: the screen behind everything is black. */
const dark = (v: number) => v === CLEAR || v === 0;
export const R = (x: number, y: number, w: number, h: number, k: string) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, k);
};
const HL = (x0: number, x1: number, y: number, k: string) => {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) P(x, y, k);
};
const VL = (x: number, y0: number, y1: number, k: string) => {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) P(x, y, k);
};
function line(x0: number, y0: number, x1: number, y1: number, k: string) {
  x0 |= 0;
  y0 |= 0;
  x1 |= 0;
  y1 |= 0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    P(x0, y0, k);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y0 += sy;
    }
  }
}
/** A sprite: rows of palette characters, `.` is clear; `map` recolours. */
function sprite(rows: readonly string[], x: number, y: number, map?: Record<string, string>) {
  for (let j = 0; j < rows.length; j++) {
    const r = rows[j] as string;
    for (let i = 0; i < r.length; i++) {
      let ch = r[i] as string;
      if (ch === '.' || ch === ' ') continue;
      if (map?.[ch] !== undefined) ch = map[ch] as string;
      if (ch === '.') continue;
      P(x + i, y + j, ch);
    }
  }
}

// ---------- the hero, an apprentice clock mechanic, facing right
// Parts are drawn without the outer outline; ink() outlines the finished silhouette.
const HEAD = [
  '...9aaa9...',
  '.9aabbbaa9.',
  '9abbaaaaaa.',
  '9aaaaaaaaa9',
  '9a9cccckkc.',
  '99adddclld.',
  '999rrrrrrr.',
  '99srrrrmrr.',
  '.9srrrrrrrr',
  '..ssrrrrsr.',
  '...ssssss..',
];
// asleep: chin on the knees, goggles pulled over the eyes
const HEAD_DOWN = [
  '...........',
  '...9aaa9...',
  '.9aabbbaa9.',
  '9abbaaaaaa.',
  '9aaaaaaaaa9',
  '99aaaaaaaa.',
  '999a9cccc..',
  '99a9dlkkd..',
  '.99srrrrr..',
  '..ssssrrs..',
  '....sss....',
];
// goal reached: face lifted, mouth open
const HEAD_UP = [
  '...9aaa9...',
  '.9aabbbaa9.',
  '9abbaaaaaa.',
  '9aaaaaaaaa9',
  '9a9cccckkc.',
  '99adddclld.',
  '999rrrrmrr.',
  '99srrrrrrrr',
  '.9srrrrrmm.',
  '..ssrrrrm..',
  '...ssssss..',
];
// torso with the open coat; the brass tank rides on the back
const TORSO = [
  'cc..tuvvvut...',
  'cdd.tuuvv5uu..',
  'cdc.tuuuv45uu.',
  'cdc7tuuuv45uu.',
  'bcb7tuuuv45uu.',
  'bcb7tuuuv45uu.',
  '9b97tuuuv8d8u.',
  '.9.7tuuuv898u.',
  '...7tuuuv44uu.',
  '...7tuuuv44uu.',
];
// coat skirt under the torso: hanging, trailing, flying, settling
const SKIRT = [
  [
    '...7tuuuv44uu..',
    '...7tuuuv44uuu.',
    '..7tuuuuv.uuuu.',
    '..7tuuuuv..uuu.',
    '..7tuuuuv..uuu.',
    '.7tuuuuuv...uu.',
    '.ttttuuuv...tt.',
  ],
  [
    '..7tuuuuv44uu..',
    '.7tuuuuuv44uuu.',
    '7ttuuuuuv.uuuu.',
    '7tuuuuuv...uuu.',
    'ttuuuuuv....uu.',
    'tttuuuv.....tt.',
    '..tttt.........',
  ],
  ['.7tuuuuuv44uu..', '7tuuuuuuv44uuu.', 'ttuuuuuuv.uuuu.', 'tuuuuuuv....uu.', 'ttuuuv......tt.', '..ttt..........'],
  [
    '...7tuuuv44uu..',
    '..7tuuuuv44uuu.',
    '..7tuuuuv.uuuu.',
    '.7tuuuuuv..uuu.',
    '.7tuuuuuv..uuu.',
    '.ttuuuuuv...uu.',
    '..ttttuuv...tt.',
  ],
];
// one leg in eight phases of the stride; X shin, Y lit edge, Z boot, W boot light. Hip at column 6.
const LEG = [
  [
    '......XY.......',
    '......XYY......',
    '.......XY......',
    '........XY.....',
    '........XY.....',
    '.........XY....',
    '.........XY....',
    '..........XY...',
    '..........ZWW..',
    '.........ZZWWW.',
    '.........mmmmm.',
  ],
  [
    '......XY.......',
    '.......XY......',
    '.......XY......',
    '........XY.....',
    '........XY.....',
    '........XY.....',
    '.......XY......',
    '.......XY......',
    '.......ZZWW....',
    '......ZZZWWW...',
    '......mmmmmm...',
  ],
  [
    '......XY.......',
    '......XY.......',
    '......XY.......',
    '......XY.......',
    '......XY.......',
    '......XY.......',
    '......XY.......',
    '......XY.......',
    '.....ZZWW......',
    '.....ZZWWW.....',
    '.....mmmmm.....',
  ],
  [
    '......XY.......',
    '.....XY........',
    '.....XY........',
    '....XY.........',
    '....XY.........',
    '...XY..........',
    '...XY..........',
    '..XY...........',
    '.XYZ...........',
    'ZZWW...........',
    'mmm............',
  ],
  [
    '......XY.......',
    '.....XY........',
    '.....XY........',
    '....XY.........',
    '....XY.........',
    '...XYY.........',
    '.XXY...........',
    'ZXY............',
    'ZZW............',
    'mm.............',
    '...............',
  ],
  [
    '......XY.......',
    '......XY.......',
    '......XYY......',
    '.......XY......',
    '.......XY......',
    '......XYY......',
    '.....XY........',
    '....XY.........',
    '...ZZWW........',
    '...mmmm........',
    '...............',
  ],
  [
    '......XYY......',
    '.......XYY.....',
    '........XYY....',
    '.........XY....',
    '........XY.....',
    '........XY.....',
    '.......XY......',
    '.......ZZWW....',
    '.......mmmmm...',
    '...............',
    '...............',
  ],
  [
    '......XYY......',
    '.......XYY.....',
    '........XY.....',
    '.........XY....',
    '.........XY....',
    '..........XY...',
    '..........XY...',
    '...........ZWW.',
    '..........ZZWWW',
    '..........mmmmm',
    '...............',
  ],
];
const LEG_NEAR = { X: '4', Y: '5', Z: '9', W: 'a' };
const LEG_FAR = { X: '2', Y: '3', Z: '8', W: '9' };
// asleep: sitting against the wall, knees up
const SIT = [
  '......tuuuuuu.....',
  '.....tuuuuuuuu45..',
  '....tuuuuuuu44455.',
  '...tuuuuuuu.44.45.',
  '..ttuuuuuu..44..45',
  '.tttuuuuu...44.9aa',
  'ttttttt....9aa9aaa',
  '..........mmmmmmmm',
  '..................',
];
// the arc torch: grip, brass valve wheel, a swan neck bent down to the nozzle. G marks the hand.
const TORCH: Record<'work' | 'down' | 'up', string[]> = {
  work: ['....dc......', 'aG5cdc6667..', 'aa..c.555566', '.a........5b', '..........bg'],
  down: ['..dc......', 'aGcd6.....', 'aa.c566...', '.a...5667.', '......55b.', '........g.'],
  up: ['........gb', '........b6', '.......667', '......56..', '...dc6....', '..cdc.....', 'aG5c......', 'aa........'],
};
// the spanner from the tool belt, for the strike: back, overhead, forward
const SPANNER: Record<'back' | 'high' | 'fwd', string[]> = {
  back: ['mm.......', 'm7m......', '.m76.....', '..m76....', '...m76...', '....m76..', '.....mG..', '......G..'],
  high: ['..m7m..', '..767..', '...6...', '...6...', '...6...', '...6...', '...G...', '...G...'],
  fwd: ['GG766666m7m', 'GG..........', '.........m7m'],
};
type Pt = [number, number];
/** A thick limb: two cells wide, lit edge on the upper or left side. */
function limb(pts: Pt[], main: string, lit: string) {
  for (let i = 0; i + 1 < pts.length; i++) {
    let [x0, y0] = pts[i] as Pt;
    const [x1, y1] = pts[i + 1] as Pt;
    const flat = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      if (flat) {
        P(x0, y0, lit);
        P(x0, y0 + 1, main);
      } else {
        P(x0, y0, lit);
        P(x0 + 1, y0, main);
      }
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) {
        e += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        e += dx;
        y0 += sy;
      }
    }
  }
}
const hand = (x: number, y: number) => {
  P(x, y, 'b');
  P(x + 1, y, 'a');
  P(x, y + 1, 'a');
  P(x + 1, y + 1, '9');
};
/** Outlines with ink everything drawn in the box, on a grid that was clear before. */
function ink(x0: number, y0: number, w: number, h: number) {
  const add: Pt[] = [];
  for (let y = y0 - 1; y <= y0 + h; y++) {
    for (let x = x0 - 1; x <= x0 + w; x++) {
      if (G(x, y) !== CLEAR) continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as Pt[]) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < x0 || yy < y0 || xx >= x0 + w || yy >= y0 + h) continue;
        const g = G(xx, yy);
        if (g !== CLEAR && g !== INK) {
          add.push([x, y]);
          break;
        }
      }
    }
  }
  for (const [x, y] of add) P(x, y, 'm');
}
function torch(kind: keyof typeof TORCH, hx: number, hy: number, tip: string): Pt {
  const rows = TORCH[kind];
  let gx = 0;
  let gy = 0;
  rows.forEach((r, j) => {
    const i = r.indexOf('G');
    if (i >= 0 && !gx) {
      gx = i;
      gy = j;
    }
  });
  sprite(rows, hx - gx, hy - gy, { G: '.', g: tip });
  const out = { work: [10, 3], down: [7, 4], up: [8, -6] }[kind] as Pt;
  return [hx + out[0], hy + out[1]];
}

export type Pose = 'run' | 'idle' | 'torch' | 'strike' | 'win' | 'sleep';

/** Draws the hero with its feet at deck height `Y`, centred on `X`. Returns the torch tip, for sparks. */
export function hero(pose: Pose, f: number, X: number, Y: number): Pt | null {
  // drawn into a scratch grid, then copied, so the outline sees only the hero
  const cell = grid();
  const ox = 60;
  const oy = 60;
  let tip: Pt | null = null;
  into(cell, () => {
    const run = pose === 'run';
    const k = f % 8;
    let raise = false;
    let bob = 0;
    let lean = 0;
    let near = 2;
    let far = 2;
    let farDx = -2;
    let skirt = 0;
    let head = HEAD;
    let fh: Pt | null = null;
    let bh: Pt | null = null;
    let tool: keyof typeof SPANNER | null = null;
    let held: keyof typeof TORCH | null = 'down';
    let lift = 0;
    let sit = false;
    let pilot = 'g';
    if (run) {
      bob = [0, 1, 0, -1][k % 4] as number;
      lean = 1;
      near = k;
      far = (k + 4) % 8;
      farDx = -1;
      skirt = [1, 2, 2, 1][k % 4] as number;
      const sw = [-3, -2, 0, 2, 3, 2, 0, -2][k] as number;
      fh = [13 + sw, 20 + bob];
      bh = [9 - sw, 20 + bob];
      held = 'down';
    } else if (pose === 'idle') {
      bob = [0, 0, 0, 1, 1, 1, 1, 0][f % 8] as number;
      fh = [14, 21];
      bh = [8, 21];
      held = 'down';
      pilot = ['g', 'h', 'g', 'f'][f % 4] as string;
      skirt = f % 8 < 4 ? 0 : 3;
    } else if (pose === 'torch') {
      near = 1;
      far = 3;
      farDx = -1;
      lean = 1;
      bob = 1;
      skirt = 3;
      const j = f % 2;
      fh = [19 - j, 18 + bob];
      bh = [11, 20 + bob];
      held = 'work';
      pilot = ['i', 'h', 'i', 'e'][f % 4] as string;
    } else if (pose === 'strike') {
      const s = Math.min(f, 7);
      near = s < 2 ? 2 : 1;
      far = s < 2 ? 2 : 3;
      farDx = -1;
      lean = s >= 3 && s <= 5 ? 2 : s >= 2 ? 1 : 0;
      bob = s >= 3 && s <= 4 ? 1 : 0;
      skirt = s >= 3 && s <= 5 ? 1 : 0;
      if (s < 2) {
        fh = [10, 8];
        tool = 'back';
      } else if (s === 2) {
        fh = [14, 6];
        tool = 'high';
      } else if (s <= 4) {
        fh = [21, 19];
        tool = 'fwd';
      } else {
        fh = [17, 18];
        tool = 'fwd';
      }
      bh = [9, 20];
      held = null;
    } else if (pose === 'win') {
      const s = Math.min(f, 9);
      lift = [0, 2, 5, 7, 7, 5, 2, 0, 0, 0][s] as number;
      head = HEAD_UP;
      bh = [11, -2 + (s > 5 ? 1 : 0)];
      fh = [17, 16];
      held = null;
      raise = true;
      pilot = 'i';
      if (lift > 2) {
        near = 6;
        far = 5;
        farDx = -1;
        skirt = 2;
      } else {
        near = 2;
        far = 2;
        skirt = s > 7 ? 0 : 3;
      }
    } else if (pose === 'sleep') sit = true;
    const hx = ox;
    const hy = oy - lift;
    if (sit) {
      sprite(SIT, hx + 3, hy + 25);
      sprite(TORSO, hx + 2, hy + 17, { c: 'b', d: 'c' });
      sprite(HEAD_DOWN, hx + 7, hy + 8);
      limb(
        [
          [hx + 11, hy + 19],
          [hx + 15, hy + 24],
          [hx + 17, hy + 26],
        ],
        't',
        'u',
      );
      hand(hx + 17, hy + 26);
    } else {
      const by = hy + bob;
      // back arm, then far leg, behind everything
      if (bh) {
        const ex = hx + bh[0] + lean;
        const ey = hy + bh[1];
        if (raise) {
          limb(
            [
              [hx + 9, by + 13],
              [hx + 10, by + 7],
              [ex, ey],
            ],
            't',
            'u',
          );
          tip = torch('up', ex, ey, pilot);
        } else
          limb(
            [
              [hx + 8 + lean, by + 13],
              [hx + bh[0] - 1 + lean, by + 16],
              [ex, ey],
            ],
            't',
            't',
          );
        hand(ex, ey);
      }
      sprite(LEG[far] as string[], hx + 5 + farDx, hy + 23, LEG_FAR);
      sprite(LEG[near] as string[], hx + 5, hy + 23, LEG_NEAR);
      sprite(SKIRT[skirt] as string[], hx + 4 + lean, by + 22);
      sprite(TORSO, hx + 4 + lean, by + 12);
      sprite(head, hx + 9 + lean + (lean > 1 ? 1 : 0), by + 1);
      // front arm and what it holds
      if (fh) {
        const sx = hx + 12 + lean;
        const sy = by + 13;
        const ex = hx + fh[0] + lean;
        const ey = hy + fh[1];
        const mx = Math.round((sx + ex) / 2) + (ey < sy ? -1 : 0);
        const my = Math.round((sy + ey) / 2) + (ey > sy + 3 ? 1 : 0);
        if (tool) {
          const r = SPANNER[tool];
          let gx = 0;
          let gy = 0;
          r.forEach((row, j) => {
            const i = row.indexOf('G');
            if (i >= 0 && !gx && !gy) {
              gx = i;
              gy = j;
            }
          });
          sprite(r, ex - gx, ey - gy, { G: '.' });
        }
        limb(
          [
            [sx, sy],
            [mx, my],
            [ex, ey],
          ],
          'u',
          'v',
        );
        if (held) tip = torch(held, ex, ey, pilot);
        hand(ex, ey);
      }
    }
    ink(ox - 12, oy - 12, 50, 50);
  });
  // copy the cell onto the scene
  for (let y = 0; y < 50; y++) {
    for (let x = 0; x < 50; x++) {
      const v = cell[(oy - 12 + y) * N + ox - 12 + x] as number;
      if (v !== CLEAR) P(X + x - 27, Y - 46 + y, KEYS[v] as string);
    }
  }
  const t = tip as Pt | null;
  return t ? [X + (t[0] - ox - 15), Y - 34 + t[1] - oy] : null;
}

// ---------- gears, rasterised straight onto the grid. Light from the upper left.
interface GearOptions {
  hub?: number;
  spokes?: number;
  win?: boolean;
  tooth?: number;
  ring?: number;
  ink?: string | false;
  hollow?: boolean;
}
/** `pal`: deep shade, shade, body, lit, highlight. */
function gear(cx: number, cy: number, r: number, teeth: number, rot: number, pal: string[], opt: GearOptions = {}) {
  const hub = opt.hub ?? Math.max(2, Math.round(r * 0.28));
  const spokes = opt.spokes ?? (r > 9 ? 5 : 0);
  const win = opt.win ?? r > 9;
  const tooth = opt.tooth ?? 2;
  const ring = opt.ring ?? Math.max(2, Math.round(r * 0.22));
  for (let y = Math.floor(cy - r - tooth - 1); y <= cy + r + tooth + 1; y++) {
    for (let x = Math.floor(cx - r - tooth - 1); x <= cx + r + tooth + 1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      let on = false;
      if (d <= r) on = true;
      else if (d <= r + tooth) {
        const u = (((((a - rot) / (2 * Math.PI)) * teeth) % 1) + 1) % 1;
        on = u < 0.46;
      }
      if (!on) continue;
      if (win && d < r - ring && d > hub + 1) {
        // spoked: windows between the spokes
        const u = (((((a - rot * 1) / (2 * Math.PI)) * spokes) % 1) + 1) % 1;
        if (u > 0.22) continue;
      }
      const lit = -(dx * 0.7 + dy * 0.7) / (d || 1);
      let k = 2;
      if (d > r - 1.2 || (d <= hub + 0.5 && d > hub - 0.6)) {
        k = lit > 0.35 ? 3 : lit < -0.45 ? 0 : 2;
        if (lit > 0.8) k = 4;
      } else if (d > r - ring) k = lit > 0.3 ? 3 : lit < -0.4 ? 1 : 2;
      else if (d <= hub - 0.6) k = d < 1.1 ? 0 : 1;
      else k = lit > 0.5 ? 3 : lit < -0.5 ? 1 : 2;
      if (d > r) k = lit > 0.2 ? 3 : lit < -0.3 ? 0 : 1;
      // far wheels: only their lit and shaded faces catch the light
      if (opt.hollow && k === 2 && d < r - 1.2 && d > hub + 1.5) continue;
      P(x, y, pal[k] as string);
    }
  }
  if (opt.ink !== false) {
    // ink line round the teeth so they read against anything behind
    const on = (x: number, y: number) => {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d <= r) return true;
      if (d > r + tooth) return false;
      const u = (((((Math.atan2(dy, dx) - rot) / (2 * Math.PI)) * teeth) % 1) + 1) % 1;
      return u < 0.46;
    };
    for (let y = Math.floor(cy - r - tooth - 2); y <= cy + r + tooth + 2; y++) {
      for (let x = Math.floor(cx - r - tooth - 2); x <= cx + r + tooth + 2; x++) {
        if (on(x, y)) continue;
        if (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1)) P(x, y, opt.ink || 'm');
      }
    }
  }
}
/** Corrosion: pits and crust placed by hand, in gear space. */
function crust(cx: number, cy: number, list: [number, number, string][]) {
  for (const [dx, dy, k] of list) P(cx + dx, cy + dy, k);
}

// ---------- the Seized Knot: a fist of rusted wheels jammed into the movement
const RUST = ['n', 'o', 'p', 'q', 'h'];
const RUST_DK = ['m', 'n', 'o', 'p', 'q'];
const EYE = ['.mmmmm.', 'mffgffm', 'mfgiigm', 'mfgiigm', 'mffgffm', '.mmmmm.'];
const EYE_HIT = ['.mmmmm.', 'mfffffm', 'mffffff', 'mmmmmmm', 'mffffff', '.mmmmm.'];
const EYE_SHUT = ['.......', '.......', 'mmmmmmm', '.fffff.', '.......', '.......'];

/** `x`, `y`: foot of the knot on the catwalk. `hp` 0 to 1 is what is left; `cracks` false leaves out the damage. */
export function boss(
  x: number,
  y: number,
  hp: number,
  f: number,
  hit: number,
  still: boolean,
  asleep: boolean,
  cracks = true,
) {
  const sh = hit > 0 ? (f % 2 ? 1 : -1) : 0;
  const X = x + sh;
  const Y = y;
  // a strained twitch: the teeth grind but cannot turn
  const r0 = still ? 0 : (f % 16) * 0.02;
  gear(X + 30, Y - 34, 11, 14, 0.1 + r0, RUST_DK, { spokes: 4 });
  gear(X + 14, Y - 28, 9, 12, 0.3 - r0, RUST, { spokes: 0, win: false, hub: 3 });
  gear(X + 33, Y - 14, 10, 13, 0.05 - r0, RUST, { spokes: 5 });
  gear(X + 16, Y - 11, 7, 10, 0.2 + r0, RUST_DK, { win: false, hub: 2 });
  // chain wrapped round the knot, links alternating
  for (let i = 0; i < 12; i++) {
    const a = -2.6 + i * 0.36;
    const cx = X + 24 + Math.round(Math.cos(a) * 19);
    const cy = Y - 22 + Math.round(Math.sin(a) * 15);
    if (i % 2) {
      P(cx, cy, 'b');
      P(cx + 1, cy, 'a');
    } else {
      P(cx, cy, 'a');
      P(cx, cy + 1, '9');
      P(cx + 1, cy, '9');
    }
  }
  crust(X + 30, Y - 34, [
    [-6, -3, 'q'],
    [-5, -3, 'q'],
    [-6, -2, 'p'],
    [4, -7, 'q'],
    [5, -7, 'p'],
    [7, 3, 'n'],
    [8, 2, 'n'],
    [-2, 8, 'n'],
  ]);
  crust(X + 14, Y - 28, [
    [-4, -5, 'h'],
    [-3, -6, 'q'],
    [3, 4, 'n'],
    [4, 3, 'n'],
    [-6, 2, 'q'],
    [-6, 3, 'p'],
  ]);
  crust(X + 33, Y - 14, [
    [-5, -6, 'q'],
    [-4, -6, 'h'],
    [6, 5, 'n'],
    [7, 4, 'm'],
    [2, 8, 'n'],
    [-8, 1, 'q'],
  ]);
  // drips of rust water
  for (const [dx, dy, l] of [
    [9, -3, 3],
    [27, -2, 2],
    [40, -6, 4],
  ] as [number, number, number][]) {
    VL(X + dx, Y + dy, Y + dy + l - 1, 'o');
    P(X + dx, Y + dy + l, 'p');
  }
  // the eye in the hub of the middle wheel
  sprite(hit > 0.5 ? EYE_HIT : hp <= 0 || asleep ? EYE_SHUT : EYE, X + 20, Y - 27);
  if (cracks) bossCracks(X, Y, hp);
  // the pin it is stuck on
  R(X + 22, Y - 3, 8, 3, '4');
  HL(X + 22, X + 29, Y - 3, '5');
  HL(X + 22, X + 29, Y - 1, '3');
}
/** Damage the walk has already done: cracks grow as the step goal nears. */
export function bossCracks(X: number, Y: number, hp: number) {
  if (hp < 0.66) {
    line(X + 36, Y - 42, X + 33, Y - 37, 'm');
    line(X + 33, Y - 37, X + 35, Y - 33, 'm');
  }
  if (hp < 0.33) {
    line(X + 8, Y - 30, X + 13, Y - 26, 'm');
    line(X + 38, Y - 18, X + 42, Y - 12, 'm');
    R(X + 29, Y - 24, 2, 2, '0');
  }
}
/** The knot broken: wheels fallen and scattered on the catwalk, `s` 0 to 1 through the fall. */
export function bossBroken(x: number, y: number, s: number) {
  const fall = (h: number, t: number) => Math.round(h * Math.min(1, t * t));
  gear(x + 6, y - 4 - (14 - fall(14, s * 1.2)), 4, 8, 0.1, RUST_DK, { win: false, hub: 1 });
  gear(x + 38, y - 5 - (26 - fall(26, s)), 5, 9, 0.5, RUST, { win: false, hub: 1 });
  gear(x + 22, y - 3 - (18 - fall(18, s * 1.1)), 3, 7, 0.2, RUST, { win: false, hub: 1 });
  R(x + 22, y - 3, 8, 3, '4');
  HL(x + 22, x + 29, y - 3, '5');
  HL(x + 22, x + 29, y - 1, '3');
}
// ---------- rust mite: a crawling corroded nut, two steps
const MITE = [
  [
    '...mmmmm...',
    '..mpqqqpm..',
    '.mpqhqppom.',
    '.mqpgioppm.',
    '.mpqqpponm.',
    '..mooonnm..',
    '.m.m...m.m.',
    'm...m.m...m',
  ],
  [
    '...........',
    '...mmmmm...',
    '..mpqqqpm..',
    '.mpqhqppom.',
    '.mqpgioppm.',
    '.mpqqpponm.',
    '..mmoonnm..',
    '.m..m.m..m.',
  ],
];

// ---------- lettering: 5 x 7 caps with Polish marks, and clock digits
const F5: Record<string, string> = {
  A: '.111.1...11...1111111...11...11...1',
  B: '1111.1...11...11111.1...11...11111.',
  C: '.11111....1....1....1....1.....1111',
  D: '1111.1...11...11...11...11...11111.',
  E: '111111....1....1111.1....1....11111',
  F: '111111....1....1111.1....1....1....',
  G: '.11111....1....1.1111...11...1.1111',
  H: '1...11...11...1111111...11...11...1',
  I: '.111...1....1....1....1....1...111.',
  J: '..111...1....1....1....1.1..1..11..',
  K: '1...11..1.1.1..11...1.1..1..1.1...1',
  L: '1....1....1....1....1....1....11111',
  M: '1...111.111.1.11.1.11...11...11...1',
  N: '1...111..11.1.11..111...11...11...1',
  O: '.111.1...11...11...11...11...1.111.',
  P: '1111.1...11...11111.1....1....1....',
  Q: '.111.1...11...11...11.1.11..1..11.1',
  R: '1111.1...11...11111.1.1..1..1.1...1',
  S: '.11111....1.....111.....1....11111.',
  T: '11111..1....1....1....1....1....1..',
  U: '1...11...11...11...11...11...1.111.',
  V: '1...11...11...11...11...1.1.1...1..',
  W: '1...11...11...11.1.11.1.111.111...1',
  X: '1...11...1.1.1...1...1.1.1...11...1',
  Y: '1...11...1.1.1...1....1....1....1..',
  Z: '11111....1...1...1...1...1....11111',
  Ł: '1....1....1.1..11...1....1....11111',
  0: '.111.1...11..111.1.111..11...1.111.',
  1: '..1...11..1.1....1....1....1..11111',
  2: '.111.1...1....1...1...1...1...11111',
  3: '1111.....1....1.111.....1....11111.',
  4: '...1...11..1.1.1..1.11111...1....1.',
  5: '111111....1111.....1....11...1.111.',
  6: '.111.1....1....1111.1...11...1.111.',
  7: '11111....1...1...1....1....1....1..',
  8: '.111.1...11...1.111.1...11...1.111.',
  9: '.111.1...11...1.1111....1....1.111.',
  ':': '.......1....1..........1....1......',
  '.': '...........................11...11.',
  '-': '................111................',
  '/': '....1....1...1...1...1....1....1...',
  '%': '11..111.1...1....1...1...1..11...11',
  '°': '.11..1..1..11......................',
  '+': '.......1....1..11111..1....1.......',
  '?': '.111.1...1....1...1...1.........1..',
  ' ': '...................................',
};
// Polish letters: base glyph plus a mark above (acute or dot) or a tail below
const MARK: Record<string, [string, 'tail' | 'acute' | 'dot']> = {
  Ą: ['A', 'tail'],
  Ć: ['C', 'acute'],
  Ę: ['E', 'tail'],
  Ń: ['N', 'acute'],
  Ó: ['O', 'acute'],
  Ś: ['S', 'acute'],
  Ź: ['Z', 'acute'],
  Ż: ['Z', 'dot'],
};
export function glyph(ch: string, x: number, y: number, k: string) {
  let g = F5[ch];
  let mark: string | null = null;
  const m = MARK[ch];
  if (!g && m) {
    g = F5[m[0]];
    mark = m[1];
  }
  if (!g) g = F5['?'] as string;
  for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (g[j * 5 + i] === '1') P(x + i, y + j, k);
  if (mark === 'acute') {
    P(x + 3, y - 2, k);
    P(x + 2, y - 1, k);
  }
  if (mark === 'dot') P(x + 2, y - 2, k);
  if (mark === 'tail') {
    P(x + 3, y + 7, k);
    P(x + 4, y + 8, k);
  }
}
export const textWidth = (s: string) => [...s].length * 6 - 1;
/** Text with a hard drop shadow one cell down and right. */
export function text(s: string, x: number, y: number, k: string, sh: string | null = 'm') {
  const a = [...s];
  if (sh) for (const [i, ch] of a.entries()) glyph(ch, x + i * 6 + 1, y + 1, sh);
  for (const [i, ch] of a.entries()) glyph(ch, x + i * 6, y, k);
  return x + a.length * 6;
}
export const textLeft = (s: string, cx: number) => Math.round(cx - textWidth(s) / 2);
const textC = (s: string, cx: number, y: number, k: string, sh?: string | null) => text(s, textLeft(s, cx), y, k, sh);
// clock digits on a 7 x 12 cell grid; the big face draws each cell as 2 x 2 then cuts the outer corners
const DG: Record<string, string[]> = {
  0: [
    ' ##### ',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    ' ##### ',
  ],
  1: [
    '  ###  ',
    ' ####  ',
    '## ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '#######',
  ],
  2: [
    ' ##### ',
    '##   ##',
    '     ##',
    '     ##',
    '     ##',
    ' ##### ',
    '##     ',
    '##     ',
    '##     ',
    '##     ',
    '##     ',
    '#######',
  ],
  3: [
    '###### ',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    '  #### ',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    '###### ',
  ],
  4: [
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '#######',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
  ],
  5: [
    '#######',
    '##     ',
    '##     ',
    '##     ',
    '##     ',
    '###### ',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    '###### ',
  ],
  6: [
    ' ##### ',
    '##     ',
    '##     ',
    '##     ',
    '##     ',
    '###### ',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    ' ##### ',
  ],
  7: [
    '#######',
    '     ##',
    '     ##',
    '    ## ',
    '    ## ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
    '   ##  ',
  ],
  8: [
    ' ##### ',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    ' ##### ',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    ' ##### ',
  ],
  9: [
    ' ##### ',
    '##   ##',
    '##   ##',
    '##   ##',
    '##   ##',
    ' ######',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    '     ##',
    ' ##### ',
  ],
};
const masks: Record<string, { m: Uint8Array; w: number; h: number }> = {};
/** Mask of a digit at scale `s`: 1 is 7 x 12, 2 is 14 x 24. */
function digitMask(d: string, s: number) {
  const key = `${d}_${s}`;
  const known = masks[key];
  if (known) return known;
  const g = DG[d] as string[];
  const w = 7 * s;
  const h = 12 * s;
  const m = new Uint8Array(w * h);
  for (let j = 0; j < 12; j++) {
    for (let i = 0; i < 7; i++) {
      if (g[j]?.[i] === '#') for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) m[(j * s + b) * w + i * s + a] = 1;
    }
  }
  if (s > 1) {
    const cut: number[] = [];
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : (m[y * w + x] as number));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!m[y * w + x]) continue;
        const u = at(x, y - 1);
        const dn = at(x, y + 1);
        const l = at(x - 1, y);
        const r = at(x + 1, y);
        if ((!u && !l) || (!u && !r) || (!dn && !l) || (!dn && !r)) cut.push(y * w + x);
      }
    }
    for (const i of cut) m[i] = 0;
  }
  masks[key] = { m, w, h };
  return masks[key];
}
export type DigitStyle = 'brass' | 'mint' | 'coral' | 'steel' | 'outline';
/** A digit: lit top edges, shaded bottom and right, ink outline, black drop shadow. */
export function digit(d: string, x: number, y: number, s: number, style: DigitStyle = 'brass') {
  const { m, w, h } = digitMask(d, s);
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : (m[j * w + i] as number));
  if (style === 'outline') {
    // always-on: only the cells just outside the glyph
    for (let j = -1; j <= h; j++) {
      for (let i = -1; i <= w; i++) {
        if (at(i, j)) continue;
        if (at(i + 1, j) || at(i - 1, j) || at(i, j + 1) || at(i, j - 1)) P(x + i, y + j, s > 1 ? 'b' : 'a');
      }
    }
    return;
  }
  for (let j = -1; j <= h + 1; j++) {
    for (let i = -1; i <= w + 1; i++)
      if (!at(i, j) && (at(i - 1, j - 1) || at(i - 1, j) || at(i, j - 1))) P(x + i, y + j, '0');
  }
  for (let j = -1; j <= h; j++) {
    for (let i = -1; i <= w; i++) {
      if (at(i, j)) continue;
      if (at(i + 1, j) || at(i - 1, j) || at(i, j + 1) || at(i, j - 1)) P(x + i, y + j, 'm');
    }
  }
  const pal =
    style === 'mint'
      ? ['j', 'k', 'l', 'l', 'j']
      : style === 'coral'
        ? ['f', 'g', 'h', 'i', 'f']
        : style === 'steel'
          ? ['4', '6', '7', '7', '4']
          : ['a', 'c', 'd', 'e', 'b'];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (!at(i, j)) continue;
      let k = pal[1] as string;
      if (!at(i, j - 1)) k = (at(i - 1, j) ? pal[2] : pal[3]) as string;
      else if (!at(i - 1, j)) k = pal[2] as string;
      if (!at(i, j + 1)) k = pal[0] as string;
      else if (!at(i + 1, j)) k = pal[4] as string;
      P(x + i, y + j, k);
    }
  }
}
/** Medium digits (7 x 12) at x, or right-aligned or centred on it. */
export function num(str: string, x: number, y: number, style: DigitStyle = 'brass', align: 'l' | 'r' | 'c' = 'l') {
  const w = str.length * 9 - 2;
  let px = align === 'r' ? x - w : align === 'c' ? Math.round(x - w / 2) : x;
  for (const ch of str) {
    if (DG[ch]) digit(ch, px, y, 1, style);
    else if (ch === '-') {
      R(px + 1, y + 5, 5, 2, 'm');
      R(px + 1, y + 5, 5, 1, '4');
    }
    px += 9;
  }
  return px;
}
/** Left edge of medium digits centred on `x`. */
export const numLeft = (str: string, x: number) => Math.round(x - (str.length * 9 - 2) / 2);
/** Text on a plate of clean black that interrupts whatever passes behind it. */
function textBox(s: string, x: number, y: number, k: string) {
  R(x - 2, y - 3, textWidth(s) + 5, 12, '0');
  return text(s, x, y, k);
}
function numBox(str: string, x: number, y: number, style: DigitStyle, align: 'l' | 'r' | 'c') {
  const w = str.length * 9 - 2;
  const px = align === 'r' ? x - w : align === 'c' ? Math.round(x - w / 2) : x;
  R(px - 2, y - 2, w + 5, 17, '0');
  return num(str, x, y, style, align);
}

// ---------- the data a picture shows
export type Lang = 'en' | 'pl';
export type Cond = 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog';
export interface Data {
  /** Hour 0 to 23 and minute, two digits each. */
  hh: string;
  mm: string;
  s: number;
  /** 1 to 31, 0 Sunday to 6 Saturday, month 1 to 12. */
  day: number;
  dow: number;
  month: number;
  steps: number;
  goal: number;
  /** 0 is no reading. */
  heart: number;
  battery: number;
  temp: number;
  /** false: no weather. */
  wx: boolean;
  cond: Cond;
  /** 0 to 8 as in the design: 4 full, 3 and 5 thin, 2 and 6 half, 1 and 7 most, 0 and 8 also full. -1 is new. */
  moon: number;
  unread: number;
  lang: Lang;
}

/** What the actors do at one moment. */
export interface Act {
  pose: Pose;
  f: number;
  x: number;
  hit: number;
  bossF: number;
  still: boolean;
  wheel: number;
  /** Fall of the broken knot, 0 to 1, or -1. */
  broke: number;
  spark: number | null;
  burst: number;
  zz: number;
  won: boolean;
  asleep: boolean;
  /** Frame counter of the whole scene, for the mite. */
  clock: number;
}

export const HERO_X = 84;
export const DECK = 118;
export const BOSS_X = 98;
export const asleepAt = (hour: number) => hour >= 23 || hour < 6;
/** Run frames per second from the heart rate. */
export const pace = (hr: number) => (hr >= 130 ? 15 : hr >= 100 ? 12 : 10);
export const MOVING = 85;

/**
 * One timeline, from seconds since the screen came on (`wake`) and since a tap. Without either it
 * is the still that stays on screen between plays. `runPace` overrides the pace from the heart rate.
 */
export function timeline(t: Data, wake?: number, tap?: number, runPace?: number): Act {
  const h = +t.hh;
  const won = t.steps >= t.goal;
  const asleep = asleepAt(h);
  const hr = t.heart;
  const out: Act = {
    pose: 'idle',
    f: 0,
    x: HERO_X,
    hit: 0,
    bossF: 0,
    still: true,
    wheel: 0,
    broke: won ? 1 : -1,
    spark: null,
    burst: 0,
    zz: -1,
    won,
    asleep,
    clock: 0,
  };
  // a tap: the spanner strike, 8 frames at 12 fps (asleep: nothing)
  if (tap !== undefined && tap < 0.75 && !asleep) {
    const f = Math.floor(tap * 12);
    out.pose = 'strike';
    out.f = f;
    if (f >= 3 && f <= 4) {
      out.hit = 1;
      out.burst = f - 2;
    }
    if (won) out.hit = 0;
    return out;
  }
  const play = (name: string, secs: number) => {
    out.still = false;
    out.clock = Math.floor((wake ?? 0) * 12);
    if (name === 'sleep') {
      out.pose = 'sleep';
      out.zz = Math.floor(secs * 8) % 16;
      out.f = out.zz;
    } else if (name === 'win') {
      out.pose = 'win';
      out.f = Math.min(Math.floor(secs * 10), 9);
      out.broke = Math.min(1, secs / 1.2);
      out.wheel = secs < 4 ? secs * 10 : 0;
    } else if (name === 'run') {
      const f = Math.floor(secs * (runPace ?? pace(hr || 90)));
      out.pose = 'run';
      out.f = f % 8;
      out.x = Math.round(-14 + (HERO_X + 14) * Math.min(1, f / 15));
    } else if (name === 'idle') {
      out.pose = 'idle';
      out.f = Math.floor(secs * 8) % 8;
    } else if (name === 'torch') {
      const f = Math.floor(secs * 12);
      out.pose = 'torch';
      out.f = f;
      out.spark = f;
      out.hit = f % 6 === 2 || f % 6 === 3 ? 1 : 0;
      out.bossF = f;
    }
  };
  if (asleep) {
    if (wake !== undefined && wake < 3) play('sleep', wake);
    else out.pose = 'sleep';
    return out;
  }
  if (won) {
    if (wake !== undefined && wake < 4) play('win', wake);
    else {
      out.pose = 'win';
      out.f = 9;
    }
    return out;
  }
  if (wake === undefined || wake >= 3.4) return out;
  if (wake < 1.6) play(hr >= MOVING ? 'run' : 'idle', wake);
  else play('torch', wake - 1.6);
  return out;
}

// ---------- the level: inside the stopped tower clock at night
export const DAYS: Record<Lang, string[]> = {
  en: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
  pl: ['NIE', 'PON', 'WTO', 'ŚRO', 'CZW', 'PIĄ', 'SOB'],
};
export const MONTHS: Record<Lang, string[]> = {
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  pl: ['STY', 'LUT', 'MAR', 'KWI', 'MAJ', 'CZE', 'LIP', 'SIE', 'WRZ', 'PAŹ', 'LIS', 'GRU'],
};
// The Game layout says GOTOWE: the design's NAPRAWIONE runs off the screen there.
export const WORDS: Record<Lang, { left: string; fixed: string; fixedGame: string; bpm: string }> = {
  en: { left: 'LEFT', fixed: 'FIXED', fixedGame: 'FIXED', bpm: 'BPM' },
  pl: { left: 'ZOST', fixed: 'NAPRAWIONE', fixedGame: 'GOTOWE', bpm: 'BPM' },
};
// stars behind the dial glass, placed by hand
const STARS: [number, number, string][] = [
  [52, 6, '7'],
  [61, 15, '6'],
  [71, 4, '6'],
  [88, 9, '7'],
  [97, 17, '5'],
  [107, 6, '6'],
  [116, 13, '5'],
  [45, 18, '5'],
  [80, 21, '5'],
  [122, 22, '6'],
];
export const DIAL = { cx: 80, cy: -24, r: 56 };
export type Phase = 'night' | 'dawn' | 'day' | 'dusk';
export const phase = (h: number): Phase => (h >= 21 || h < 5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk');

/** Pieces of the glass, so each can be its own picture. */
export type GlassPart = 'sky' | 'stars' | 'moon' | 'clouds' | 'fall' | 'fog' | 'mullions';
const ALL_GLASS: GlassPart[] = ['sky', 'stars', 'moon', 'clouds', 'fall', 'fog', 'mullions'];
/** The glass dial far behind: the back of the clock face, and the sky beyond it. */
export function glass(t: Data, ph: Phase, only: GlassPart[] = ALL_GLASS) {
  const { cx, cy, r } = DIAL;
  const X = cx;
  const has = (p: GlassPart) => only.includes(p);
  const sky = {
    night: ['0', '1', '1', '2'],
    dawn: ['3', '4', '9', 'a'],
    day: ['4', '5', '5', '6'],
    dusk: ['2', '3', '9', 'f'],
  }[ph];
  const cond = t.cond;
  if (has('sky')) {
    for (let y = 0; y <= cy + r + 3; y++) {
      for (let x = X - r - 4; x <= X + r + 4; x++) {
        const d = Math.hypot(x + 0.5 - X, y + 0.5 - cy);
        if (d > r + 3) continue;
        if (d > r) {
          // iron ring
          P(x, y, d > r + 2 ? '2' : x < X ? '4' : '3');
          continue;
        }
        const band = y < 8 ? 0 : y < 16 ? 1 : y < 24 ? 2 : 3;
        P(x, y, sky[band] as string);
      }
    }
  }
  if (has('stars') && (ph === 'night' || ph === 'dusk')) {
    for (const [x, y, k] of STARS) if (cond === 'clear' || (cond === 'cloudy' && x % 3 === 0)) P(x, y, k);
  }
  if (has('moon')) {
    // moon at night and dusk, sun by day, the rising sun at dawn, behind the glass
    if (ph === 'night' || ph === 'dusk') {
      const mx = X + 20;
      const my = 10;
      const mp = t.moon;
      for (let y = -4; y <= 4; y++) {
        for (let x = -4; x <= 4; x++) {
          if (x * x + y * y > 17) continue;
          const sx = (mp - 4) * 2.2;
          const lit = mp >= 0 && ((x - sx) * (x - sx) + y * y > 17 || mp === 4);
          P(mx + x, my + y, lit ? (x + y < -2 ? 'e' : '7') : '3');
        }
      }
    } else if (ph === 'day') {
      for (let y = -4; y <= 4; y++) {
        for (let x = -4; x <= 4; x++) if (x * x + y * y <= 15) P(X - 22 + x, 10 + y, x * x + y * y <= 6 ? 'e' : 'd');
      }
    } else {
      for (let y = -4; y <= 4; y++) {
        for (let x = -4; x <= 4; x++) if (x * x + y * y <= 15 && y < 2) P(X + 24 + x, 24 + y, y < -1 ? 'd' : 'c');
      }
    }
  }
  // weather on the outside of the glass
  if (has('clouds') && (cond === 'cloudy' || cond === 'rain' || cond === 'storm')) {
    const ck = ph === 'day' ? ['6', '7'] : ['3', '4'];
    for (const [x0, y0, w] of [
      [48, 12, 22],
      [86, 5, 26],
      [100, 19, 18],
    ] as Pt3[]) {
      for (let i = 0; i < w; i++) {
        const hgt = Math.round(2.2 * Math.sin((Math.PI * i) / w) + (i % 7 < 3 ? 1 : 0));
        for (let j = 0; j <= hgt; j++) P(x0 + i, y0 - j, (j === hgt ? ck[1] : ck[0]) as string);
      }
    }
  }
  if (has('fall') && (cond === 'rain' || cond === 'storm')) {
    for (let i = 0; i < 14; i++) {
      const x = 34 + i * 7 + ((i * 5) % 4);
      const y = (i * 11) % 18;
      P(x, y, '6');
      P(x - 1, y + 1, '5');
    }
  }
  if (has('fall') && cond === 'snow') {
    for (let i = 0; i < 16; i++) {
      const x = 36 + i * 6 + ((i * 3) % 5);
      const y = ((i * 7) % 22) % 30;
      if (y < 30) P(x, y, 'w');
    }
  }
  if (has('fog') && cond === 'fog') {
    for (const y of [14, 15, 22, 23, 28])
      for (let x = X - r; x <= X + r; x++) if (((x >> 2) + y) % 3) P(x, y, ph === 'day' ? '6' : '3');
  }
  if (has('mullions')) {
    // the hour spokes of the face, seen from behind, and its inner ring
    for (let hr = 1; hr < 6; hr++) {
      const a = (hr * Math.PI) / 6;
      for (let s = 8; s < r; s++) {
        const x = Math.round(X + Math.cos(a) * s);
        const y = Math.round(cy + Math.sin(a) * s);
        if (y < 0) continue;
        P(x, y, '2');
        P(x + (a < Math.PI / 2 ? -1 : 1), y, '1');
      }
      const mx = Math.round(X + Math.cos(a) * (r - 5));
      const my = Math.round(cy + Math.sin(a) * (r - 5));
      if (my > 0) R(mx - 1, my - 1, 3, 3, '1');
    }
    for (let a = 0.35; a < Math.PI - 0.35; a += 0.012) {
      const x = Math.round(X + Math.cos(a) * 36);
      const y = Math.round(cy + Math.sin(a) * 36);
      if (y >= 0) P(x, y, '2');
    }
  }
}
type Pt3 = [number, number, number];
/** Light falling from the glass: two narrow stepped shafts, only on black. */
export function shafts() {
  for (let y = 30; y < DECK; y++) {
    const x0 = Math.round(54 + (y - 30) * 0.42);
    for (let x = x0; x < x0 + (y % 9 < 5 ? 5 : 4); x++) if (dark(G(x, y))) P(x, y, '1');
  }
}
/** The great wheel behind the catwalk: still until the goal, then it turns. */
export function greatWheel(rot: number) {
  gear(80, 124, 42, 36, rot, ['1', '2', '2', '3', '4'], {
    spokes: 6,
    ring: 4,
    hub: 7,
    tooth: 3,
    ink: '0',
    hollow: true,
  });
}
export function sideGears(rot: number, part?: 'left' | 'small' | 'right') {
  if (!part || part === 'left')
    gear(4, 70, 22, 16, 0.4 + rot * 0.5, ['1', '2', '3', '4', '5'], {
      spokes: 5,
      ring: 4,
      hub: 5,
      tooth: 3,
      ink: '0',
      hollow: true,
    });
  if (!part || part === 'small')
    gear(26, 40, 9, 10, -0.2 - rot, ['1', '2', '3', '4', '5'], { spokes: 0, win: false, hub: 3, tooth: 2, ink: '0' });
  if (!part || part === 'right')
    gear(158, 86, 20, 15, -0.3 - rot * 0.5, ['1', '2', '3', '4', '5'], {
      spokes: 5,
      ring: 4,
      hub: 5,
      tooth: 3,
      ink: '0',
      hollow: true,
    });
}
export const wheelRot = (wheel: number) => (wheel * Math.PI) / 54;
function chain(x: number, y0: number, y1: number, off = 0) {
  for (let y = y0; y <= y1; y++) {
    const p = (y + off) % 4;
    if (p === 0) {
      P(x, y, '4');
      P(x + 1, y, '3');
    } else if (p === 2) P(x, y, '2');
    else {
      P(x - 1, y, '3');
      P(x + 2, y, '2');
    }
  }
}
export const chains = () => {
  chain(17, 20, DECK - 15, 0);
  chain(150, 30, DECK - 40, 2);
};
/** A hanging cage lamp; level 0 out, 1 dim, 2 lit. */
export function lamp(x: number, y: number, level: number) {
  VL(x + 2, 0, y - 1, '2');
  const core = level >= 2 ? 'e' : level === 1 ? 'b' : '9';
  const glow = level >= 2 ? 'd' : level === 1 ? 'a' : '8';
  sprite(
    [
      '..m..',
      '.m4m.',
      'm444m',
      `m${glow}${core}${glow}m`,
      `m${core}${core}${core}m`,
      `m${glow}${core}${glow}m`,
      '.m4m.',
    ],
    x,
    y,
  );
  if (level === 2) {
    P(x - 1, y + 4, 'a');
    P(x + 5, y + 4, 'a');
  }
}
/** Lamp levels from the battery. */
export const lampA = (b: number) => (b > 10 ? 2 : 1);
export const lampB = (b: number) => (b > 30 ? 2 : b > 10 ? 1 : 0);
/** Catwalk: deck, rail behind, truss under. A pool of lamp light on the deck at `lx` (lamp level `lv`). */
export function catwalk(lx: number, lv: number) {
  const y = DECK;
  for (let x = 0; x < N; x++) {
    P(x, y - 14, '4');
    P(x, y - 15, '3');
    P(x, y - 8, '3');
  }
  for (let x = 0; x < N; x += 16) {
    VL(x, y - 14, y - 1, '3');
    VL(x + 1, y - 14, y - 1, '2');
  }
  for (let x = 0; x < N; x++) {
    const pool = lv > 0 && Math.abs(x - lx - 2) < (lv === 2 ? 14 : 8);
    P(x, y, pool ? (Math.abs(x - lx - 2) < (lv === 2 ? 7 : 4) ? 'c' : 'b') : '5');
    P(x, y + 1, pool ? 'a' : '4');
    P(x, y + 2, '3');
    P(x, y + 3, '2');
  }
  for (let x = 4; x < N; x += 8) P(x, y + 2, '5');
  for (let x = 0; x < N; x++) {
    P(x, y + 4, '2');
    P(x, y + 9, '2');
  }
  for (let x = 0; x < N + 12; x += 12) {
    line(x, y + 5, x + 5, y + 8, '2');
    line(x + 6, y + 8, x + 11, y + 5, '1');
  }
}
// sparks: each one a fixed throw from the contact point, falling under gravity; colour cools with age
const THROW: Pt[] = [
  [-1.6, -2.4],
  [-2.6, -1.2],
  [-0.6, -3],
  [-2, -2],
  [-3, -0.4],
  [-1, -1.6],
  [0.4, -2.6],
  [-2.2, -2.8],
  [-1.2, -0.8],
  [-2.8, -1.8],
  [0.8, -1.8],
  [-0.2, -2.2],
  [1.4, -2.2],
  [-3.2, -1],
  [1, -1],
  [-1.8, -3.2],
  [2, -1.4],
  [-0.8, -2.6],
];
export function sparks(x: number, y: number, f: number, n = 12, burst = 1) {
  const col = ['i', 'i', 'h', 'h', 'g', 'g', 'f', 'f'];
  for (let i = 0; i < n; i++) {
    const [vx, vy] = THROW[i % THROW.length] as Pt;
    const age = (f + i * 5) % 8;
    const k = burst;
    const px = x + Math.round(vx * age * k);
    const py = y + Math.round(vy * age * k + 0.4 * age * age);
    // a streak back along the throw while it is fresh
    const tx = px - Math.round(vx * k * 0.6);
    const ty = py - Math.round((vy + 0.8 * age) * k * 0.6);
    if (age < 5 && (tx !== px || ty !== py)) P(tx, ty, col[Math.min(7, age + 2)] as string);
    P(px, py, col[age] as string);
    // embers bounce once on the deck
    if (py > DECK - 1) P(px, DECK - 1, col[Math.min(7, age + 1)] as string);
  }
  // the arc: a white-hot cluster at the contact point, flickering between two shapes
  const A = f % 2 ? ['..h..', '.hih.', 'hiiih', '.hig.', '..g..'] : ['.h...', 'hiih.', '.iiih', '.hih.', '..h..'];
  sprite(A, x - 2, y - 2);
}
/** Lit glow round the arc: a few warm cells on what is near, no blur. */
export function arcGlow(x: number, y: number) {
  for (const [dx, dy] of [
    [-3, -2],
    [-2, -3],
    [3, -2],
    [-4, 0],
    [4, 1],
    [-3, 2],
    [2, 3],
    [0, -4],
    [-5, -1],
    [5, -1],
    [1, -5],
    [-4, 3],
    [4, 3],
    [-1, 4],
  ] as Pt[]) {
    const g = G(x + dx, y + dy);
    if (g >= 0 && !dark(g) && g !== INK) P(x + dx, y + dy, 'h');
  }
}

// ---------- interface
const WX: Record<string, string[]> = {
  clear_n: ['...777...', '..77.....', '.77......', '.77......', '.777.....', '..7777.7.', '...777...'],
  clear_d: ['....d....', '.d.ddd.d.', '..ddddd..', 'ddddedddd', '..ddddd..', '.d.ddd.d.', '....d....'],
  cloudy: ['...666...', '..67776..', '.6777776.', '677777776', '577777775', '.5555555.', '.........'],
  rain: ['...666...', '.6777776.', '677777776', '.5555555.', '..6..6...', '.6..6..6.', '6..6..6..'],
  snow: ['...666...', '.6777776.', '677777776', '.5555555.', '..w...w..', 'w...w...w', '..w...w..'],
  fog: ['666666666', '.........', '..6666666', '.........', '666666...', '.........', '.66666666'],
  storm: ['...666...', '.6777776.', '677777776', '.5555ed5.', '....ed...', '...ed....', '...d.....'],
};
export const WEATHER_X = 34;
export const WEATHER_Y = 15;
export const weatherKey = (t: Data) => (t.cond === 'clear' ? (phase(+t.hh) === 'day' ? 'clear_d' : 'clear_n') : t.cond);
export const WEATHER_KEYS = Object.keys(WX);
/** The weather glyph alone; the temperature is text. */
export function weatherIcon(key: string, x = WEATHER_X, y = WEATHER_Y) {
  sprite(WX[key] as string[], x, y);
}
// Wear OS status icons start at x=188. Keep the last temperature cell to their left.
export function weatherPosition(length: number) {
  return length > 3 ? { x: 62 - 6 * length, y: 19, stacked: true } : { x: 44, y: 15, stacked: false };
}
function weather(t: Data) {
  if (!t.wx) {
    text('--°', 44, WEATHER_Y, '5');
    return;
  }
  const label = `${t.temp}°`;
  const { x, y, stacked } = weatherPosition(label.length);
  if (stacked) weatherIcon(weatherKey(t), 44, 10);
  else weatherIcon(weatherKey(t));
  text(label, x, y, 'w');
}
/** Pneumatic tube receiver: capsules that have arrived, the count beside it. */
export const TUBE = { x: 106, y: 8 };
export function tube(n: number, count = true) {
  const { x, y } = TUBE;
  R(x, y, 5, 1, '4');
  for (let j = 1; j < 12; j++) {
    P(x, y + j, '3');
    P(x + 4, y + j, '2');
    P(x + 1, y + j, j < 4 ? '4' : '1');
    P(x + 2, y + j, '1');
    P(x + 3, y + j, '1');
  }
  R(x - 1, y + 12, 7, 2, '4');
  HL(x - 1, x + 5, y + 12, '5');
  for (let i = 0; i < Math.min(3, n); i++) {
    const cy = y + 9 - i * 3;
    R(x + 1, cy, 3, 2, 'w');
    P(x + 3, cy + 1, 'c');
  }
  if (!count) return;
  if (n > 0) text(String(Math.min(n, 99)), x + 8, y + 4, 'w');
  if (n === 0) text('0', x + 8, y + 4, '4');
}
/** The heart pressure gauge: needle on the grid, 40 to 200 bpm over three quarters of a turn. */
export function gauge(hr: number, cx: number, cy: number, r: number) {
  for (let y = -r - 1; y <= r + 1; y++) {
    for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y);
      if (d > r + 1.2) continue;
      P(cx + x, cy + y, d > r + 0.2 ? 'm' : d > r - 1 ? (x + y < 0 ? 'd' : 'b') : '1');
    }
  }
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * 0.75 + (i * Math.PI * 1.5) / 8;
    const x = Math.round(cx + Math.cos(a) * (r - 2));
    const y = Math.round(cy + Math.sin(a) * (r - 2));
    P(x, y, i >= 6 ? 'g' : '5');
  }
  if (hr > 0) {
    const v = Math.max(0, Math.min(1, (hr - 40) / 160));
    const a = Math.PI * 0.75 + v * Math.PI * 1.5;
    line(cx, cy, Math.round(cx + Math.cos(a) * (r - 2)), Math.round(cy + Math.sin(a) * (r - 2)), hr >= 130 ? 'g' : 'k');
  }
  P(cx, cy, 'c');
}
/** The energy cell: glass cylinder, ten charge bands; low charge turns coral. */
export function cell(b: number, x: number, y: number, h: number) {
  b = Math.max(0, Math.min(100, b | 0));
  const n = Math.round(b / 10);
  const low = b <= 15;
  R(x + 2, y - 2, 3, 2, 'c');
  P(x + 2, y - 2, 'd');
  for (let j = 0; j < h; j++) {
    P(x, y + j, 'b');
    P(x + 6, y + j, 'a');
    for (let i = 1; i < 6; i++) P(x + i, y + j, '1');
  }
  HL(x, x + 6, y, 'c');
  HL(x, x + 6, y + h - 1, 'a');
  const bands = Math.round((n * (h - 3)) / 10);
  for (let j = 0; j < bands; j++) {
    const yy = y + h - 2 - j;
    for (let i = 1; i < 6; i++) P(x + i, yy, low ? (i === 1 ? 'h' : 'g') : i === 1 ? 'l' : i === 5 ? 'j' : 'k');
  }
  for (let j = 2; j < h - 2; j += 3) P(x + 1, y + j, '5');
}
/** The escapement: a 15-tooth wheel that steps 6 degrees a second, and the anchor that lets it. */
export function escapement(s: number, cx: number, cy: number) {
  gear(cx, cy, 4, 15, (-s * Math.PI) / 30, ['3', '4', '5', '6', '7'], { win: false, hub: 1, tooth: 1, spokes: 0 });
  P(cx, cy, 'c');
  const side = s % 2;
  line(cx - 5, cy - 6, cx, cy - 8, 'b');
  line(cx, cy - 8, cx + 5, cy - 6, 'b');
  P(cx, cy - 8, 'd');
  // the pallet that is in the teeth this second
  if (side) {
    P(cx - 5, cy - 5, 'd');
    P(cx + 5, cy - 6, 'a');
  } else {
    P(cx + 5, cy - 5, 'd');
    P(cx - 5, cy - 6, 'a');
  }
}
/** Brass counter drum: two light digits in a dark window. Its digits are text. */
export function drum(x: number, y: number, s?: number) {
  R(x - 2, y - 2, 16, 11, 'm');
  R(x - 1, y - 1, 14, 9, 'a');
  HL(x - 1, x + 12, y - 1, 'c');
  R(x, y, 12, 7, '0');
  if (s === undefined) return;
  const str = String(s).padStart(2, '0');
  for (let i = 0; i < 2; i++) glyph(str[i] as string, x + 1 + i * 6, y, 'w');
}
/** The stage sign: an enamel plate hung from the rail by two chains. `width` in characters of its longest line. */
export function sign(lines: string[], x: number, y: number, width: number) {
  const w = width * 6 - 1 + 6;
  const h = lines.length * 10 + 2;
  chain(x + 3, y - 8, y - 1);
  chain(x + w - 4, y - 8, y - 1);
  R(x, y, w, h, 'm');
  R(x + 1, y + 1, w - 2, h - 2, 't');
  HL(x + 1, x + w - 2, y + 1, 'u');
  HL(x + 1, x + w - 2, y + h - 2, '1');
  P(x + 2, y + 2, 'c');
  P(x + w - 3, y + 2, 'c');
  lines.forEach((s, i) => {
    textC(s, x + w / 2, y + 3 + i * 10, i ? '7' : 'w', '1');
  });
  return w;
}
/** The boss bar frame; `fill` cells of red, or the whole of what is left. */
export function bossBar(x: number, y: number, w: number, fill: number) {
  gear(x + 4, y + 3, 3, 6, 0.3, RUST, { win: false, hub: 1, tooth: 1 });
  P(x + 4, y + 3, 'g');
  const bx = x + 11;
  const bw = w - 11;
  R(bx, y, bw, 7, 'm');
  R(bx + 1, y + 1, bw - 2, 5, '1');
  for (let i = 0; i < fill; i++) {
    P(bx + 2 + i, y + 2, 'h');
    P(bx + 2 + i, y + 3, 'g');
    P(bx + 2 + i, y + 4, 'f');
  }
  for (let i = 8; i < bw - 4; i += 8) P(bx + 2 + i, y + 5, 'm');
  HL(bx, bx + bw - 1, y, 'b');
  HL(bx, bx + bw - 1, y + 6, '9');
}
/** Cells of red in a bar `w` wide for what is left of the goal. */
export const barFill = (t: Data, w: number) => Math.round((w - 15) * (Math.max(0, t.goal - t.steps) / t.goal));

/** The dial band that follows the circle round the bottom. */
export function band() {
  for (let y = 100; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const d = Math.hypot(x + 0.5 - 80, y + 0.5 - 80);
      if (d < 62) continue;
      if (d < 63.2) {
        P(x, y, 'm');
        continue;
      }
      if (d < 64.4) {
        P(x, y, x < 80 ? 'c' : 'b');
        continue;
      }
      if (d < 65.6) {
        P(x, y, 'a');
        continue;
      }
      if (d < 66.6) {
        P(x, y, 'm');
        continue;
      }
      P(x, y, '0');
    }
  }
  for (let i = 1; i <= 7; i++) {
    const a = Math.PI * (0.2 + i * 0.075);
    const x = Math.round(80 + Math.cos(a) * 64);
    const y = Math.round(80 + Math.sin(a) * 64);
    P(x, y, 'e');
    P(x + 1, y + 1, '9');
  }
  // end bolts where the band meets the scene
  for (const sx of [-1, 1]) {
    const a = Math.PI / 2 - sx * Math.PI * 0.36;
    const x = Math.round(80 + Math.cos(a) * 64.5);
    const y = Math.round(80 + Math.sin(a) * 64.5);
    sprite(['.mmm.', 'mcdbm', 'mdeam', 'mbaam', '.mmm.'], x - 2, y - 2);
  }
}
export const TIME_Y = 29;
export const TIME_X = [46, 62, 84, 100];
/** The clock, four digits and the colon. */
export function time(hh: string, mm: string, y: number, style: DigitStyle) {
  const ds = [hh[0], hh[1], mm[0], mm[1]] as string[];
  ds.forEach((d, i) => {
    digit(d, TIME_X[i] as number, y, 2, style);
  });
  colon(y, style);
}
export function colon(y: number, style: DigitStyle) {
  for (const yy of [y + 6, y + 15]) {
    if (style === 'outline') {
      for (const [i, j] of [
        [-1, 0],
        [-1, 1],
        [2, 0],
        [2, 1],
        [0, -1],
        [1, -1],
        [0, 2],
        [1, 2],
      ] as Pt[])
        P(78 + i, yy + j, 'b');
    } else {
      R(77, yy - 1, 4, 4, 'm');
      R(78, yy, 2, 2, 'c');
      P(78, yy, 'e');
      P(79, yy + 1, 'a');
      P(80, yy + 2, '0');
      P(80, yy + 1, '0');
      P(79, yy + 2, '0');
    }
  }
}

// ---------- the actors, in the design's order
export interface ActorParts {
  boss?: boolean;
  /** Draw the boss without its cracks. */
  bossClean?: boolean;
  mite?: boolean;
  hero?: boolean;
  /** Sparks, the strike burst, sleep marks and the notes of joy. */
  effects?: boolean;
  glow?: boolean;
}
export const ALL_ACTORS: ActorParts = { boss: true, mite: true, hero: true, effects: true, glow: true };
export function actors(t: Data, A: Act, parts: ActorParts = ALL_ACTORS) {
  const f = A.still ? 0 : A.clock;
  const hp = Math.max(0, 1 - t.steps / t.goal);
  if (parts.boss) {
    if (A.won) bossBroken(BOSS_X, DECK, A.broke < 0 ? 1 : A.broke);
    else boss(BOSS_X, DECK, hp, A.bossF, A.hit, A.still, A.asleep, !parts.bossClean);
  }
  // a rust mite on the boss's top wheel, chewing (it crawls only while the scene plays)
  if (parts.mite && !A.won && !A.asleep) {
    sprite(MITE[A.still ? 0 : (f >> 1) % 2] as string[], BOSS_X + 25, DECK - 55 - (A.still ? 0 : (f >> 2) % 2));
  }
  const tip = parts.hero || parts.effects || parts.glow ? heroAt(A, !!parts.hero) : null;
  if (A.pose === 'torch' && tip) {
    if (parts.effects) sparks(tip[0], tip[1], A.spark ?? 0, 14, 1);
    if (parts.glow) arcGlow(tip[0], tip[1]);
  }
  if (!parts.effects) return;
  if (A.pose === 'strike' && A.burst) {
    const x = BOSS_X + 8;
    const y = DECK - 14;
    sparks(x, y, A.burst + 2, 12, 1.6);
    for (const [dx, dy] of [
      [0, -3],
      [3, 0],
      [0, 3],
      [-3, 0],
      [2, -2],
      [-2, 2],
      [2, 2],
      [-2, -2],
    ] as Pt[])
      P(x + dx, y + dy, 'i');
  }
  if (A.pose === 'sleep') {
    const z = A.zz < 0 ? 6 : A.zz;
    for (const o of [0, 5]) {
      const k = (z + o * 2) % 16;
      if (k > 11) continue;
      glyph('Z', A.x + 8 + Math.round(k / 3), DECK - 38 - k, k < 6 ? '7' : '5');
    }
  }
  if (A.won && A.wheel > 0 && A.f >= 8)
    for (let i = 0; i < 3; i++) P(A.x + 18 + i * 3, DECK - 36 - ((A.f + i) % 3), 'd');
}
/** The hero, drawn or only placed: the tip of the torch is needed for sparks either way. */
function heroAt(A: Act, draw: boolean): Pt | null {
  if (draw) return hero(A.pose, A.f, A.x, DECK);
  const save = B;
  B = grid();
  try {
    return hero(A.pose, A.f, A.x, DECK);
  } finally {
    B = save;
  }
}

// ---------- layouts, as the design draws them
export type Layout = 'game' | 'scene' | 'data';
export const LAMP_A: Record<'game' | 'scene', Pt> = { game: [66, 64], scene: [28, 76] };
export const LAMP_B: Pt = [144, 62];
export const dateLines = (t: Data): [string, string] => [
  DAYS[t.lang][t.dow] as string,
  `${t.day} ${MONTHS[t.lang][t.month - 1]}`,
];
/** Where the Data layout's date sits; the design's calendar ticket above it is left out. */
export const DATA_DATE_Y = 117;

export function world(t: Data, A: Act, m: 'game' | 'scene') {
  glass(t, phase(+t.hh));
  shafts();
  const rot = wheelRot(A.wheel);
  greatWheel(rot);
  sideGears(rot);
  chains();
  const la = LAMP_A[m];
  catwalk(la[0] + 2, lampA(t.battery));
  lamp(la[0], la[1], lampA(t.battery));
  lamp(LAMP_B[0], LAMP_B[1], lampB(t.battery));
}
export function layoutGame(t: Data, A: Act) {
  const W = WORDS[t.lang];
  world(t, A, 'game');
  const [dw, dt] = dateLines(t);
  sign([dw, dt], 16, 64, Math.max(dw.length, dt.length));
  actors(t, A);
  band();
  weather(t);
  tube(t.unread);
  time(t.hh, t.mm, TIME_Y, 'brass');
  bossBar(22, 56, 90, barFill(t, 90));
  const left = Math.max(0, t.goal - t.steps);
  text(left > 0 ? String(left) : W.fixedGame, 115, 56, left > 0 ? 'h' : 'k');
  gauge(t.heart, 22, 119, 7);
  textBox(t.heart > 0 ? String(t.heart) : '--', 33, 131, t.heart >= 130 ? 'g' : 'k');
  cell(t.battery, 132, 110, 16);
  const s = `${t.battery}%`;
  textBox(s, 131 - textWidth(s), 131, t.battery <= 15 ? 'g' : 'k');
  escapement(t.s, 62, 146);
  drum(74, 141, t.s);
  textBox(String(t.steps), 90, 141, 'd');
}
export function layoutScene(t: Data, A: Act) {
  world(t, A, 'scene');
  actors(t, A);
  time(t.hh, t.mm, TIME_Y, 'brass');
  const [dw, dt] = dateLines(t);
  const line = `${dw} ${dt}`;
  sign([line], 46, 60, line.length);
}
export function layoutData(t: Data, A: Act) {
  const W = WORDS[t.lang];
  glass(t, phase(+t.hh));
  greatWheel(wheelRot(A.wheel));
  sideGears(0);
  band();
  weather(t);
  tube(t.unread);
  time(t.hh, t.mm, TIME_Y, 'brass');
  // left flank: the torch pressure gauge, large, the rate under it
  gauge(t.heart, 32, 71, 13);
  numBox(t.heart > 0 ? String(t.heart) : '--', 34, 87, t.heart >= 130 ? 'coral' : 'mint', 'c');
  textBox(W.bpm, Math.round(38 - textWidth(W.bpm) / 2), 103, '5');
  // right flank: the energy cell, tall, the charge under it
  cell(t.battery, 124, 59, 25);
  numBox(String(t.battery), 126, 87, t.battery <= 15 ? 'coral' : 'mint', 'c');
  textBox('%', 121, 103, '5');
  // centre: the knot, steps left to the goal in large digits over its bar
  const left = Math.max(0, t.goal - t.steps);
  if (left > 0) {
    num(String(left), 80, 62, 'coral', 'c');
    textC(W.left, 80, 76, 'h');
  } else textC(W.fixed, 80, 66, 'k');
  bossBar(50, 86, 62, barFill(t, 62));
  textC(`${t.steps}/${t.goal}`, 80, 96, 'd');
  const [dw, dt] = dateLines(t);
  textC(`${dw} ${dt}`, 80, DATA_DATE_Y, '7');
  escapement(t.s, 64, 147);
  drum(76, 142, t.s);
}
/** The barrel in cross section. The strip runs from the arbor to a hook on
 * the inner wall. Only the leading edges of the steel teeth catch light. */
function barrel() {
  const cx = 80;
  const cy = 98;
  const wheel = ['2', '2', '3', '4', '5'];
  gear(cx, cy, 24, 16, -0.09, wheel, { tooth: 3, ring: 2, win: false, ink: false });
  for (let y = -22; y < 22; y++)
    for (let x = -22; x < 22; x++) if (Math.hypot(x + 0.5, y + 0.5) <= 22) P(cx + x, cy + y, '0');

  // Two and a half turns. Sample to sub-cell precision so there are no
  // breaks where the strip bends back on itself.
  for (let i = 0; i <= 560; i++) {
    const u = i / 560;
    const angle = Math.PI * (5 * u + 0.67);
    const r = 3 + u * 17;
    const dx = Math.floor(r * Math.cos(angle));
    const dy = Math.floor(r * Math.sin(angle));
    P(cx + dx, cy + dy, dx + dy < 0 ? 'b' : 'a');
  }
  sprite(['.44.', '4bb3', '4a93', '.33.'], cx + 9, cy - 20);
  sprite(
    ['..4444..', '.45..43.', '45....43', '4..ba..3', '4..a9..3', '34....32', '.33..32.', '..3322..'],
    cx - 4,
    cy - 4,
  );
  gear(cx + 30, cy + 18, 8, 8, 0.24, wheel, { win: true, tooth: 2, spokes: 4, hub: 1, ring: 2, ink: false });
  R(cx + 29, cy + 17, 2, 2, 'a');
}

/** Always-on: outline time above the exposed mainspring. */
export function layoutAmbient(t: Data) {
  time(t.hh, t.mm, TIME_Y, 'outline');
  ambientDial();
}
export function ambientDial() {
  const { cx, cy, r } = DIAL;
  // Keep the glass rim clear of the top row of the large clock digits.
  for (let a = 0.82; a < Math.PI - 0.82; a += 0.01) {
    const x = Math.round(cx + Math.cos(a) * (r + 2));
    const y = Math.round(cy - 11 + Math.sin(a) * (r + 2));
    if (y >= 0) P(x, y, '3');
  }
  barrel();
}
export function layout(m: Layout, t: Data, A: Act) {
  if (m === 'game') layoutGame(t, A);
  else if (m === 'scene') layoutScene(t, A);
  else layoutData(t, A);
}
