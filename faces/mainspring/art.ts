// Bake individual moving parts, not the Cartesian product of layouts, poses and watch data.
import type { ArtEntry, BitmapFontArt, FaceArt } from '@watchface/render';
import { c } from '@watchface/render/paint';
import * as g from './grid.ts';

const sample: g.Data = {
  hh: '10',
  mm: '08',
  s: 36,
  day: 17,
  dow: 4,
  month: 12,
  steps: 0,
  goal: 10000,
  heart: 72,
  battery: 78,
  temp: 12,
  wx: true,
  cond: 'clear',
  moon: 4,
  unread: 2,
  lang: 'en',
};
const win = { ...sample, steps: sample.goal };
const night = { ...sample, hh: '01' };
const raster = (paint: () => void) => g.into(g.grid(), paint);
const colours = g.KEYS.map((k) => g.PALETTE[k] as string);

// Horizontal runs preserve every edge, including the one-cell shadows on bitmap glyphs.
function blit(data: g.Grid, width = g.N, height = g.N) {
  const scale = g.CELL;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; ) {
      const start = x;
      const colour = data[y * g.N + x] as number;
      do {
        x++;
      } while (x < width && data[y * g.N + x] === colour);
      if (colour === g.CLEAR) continue;
      c.fillStyle = colours[colour] as string;
      c.fillRect(start * scale, y * scale, (x - start) * scale, scale);
    }
  }
}
function picture(fn: (k: number) => void, frames?: number): ArtEntry {
  return { pixel: true, frames, draw: (k) => blit(raster(() => fn(k))) };
}
const darkSky = (k: number): g.Phase => (k ? 'day' : 'night');
const phases: g.Phase[] = ['night', 'dawn', 'day', 'dusk'];
// WFF starts at new moon. The pixel drawing numbers the lit portion from each side.
const moons = [-1, 3, 2, 1, 4, 7, 6, 5];
const charges = [0, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const rate = (k: number) => (k === 0 ? 0 : 38 + k * 2);
const sky = picture((k) => {
  const ph = phases[k] as g.Phase;
  g.glass(sample, ph, ph === 'dawn' || ph === 'day' ? ['sky', 'moon'] : ['sky']);
}, 4);

// Six hold frames let the first pose read before the action. The last visible frame
// is the resting pose, except for transient parts which end with an empty frame.
const wake = (k: number) => Math.max(0, k - 6) / 12;
const wheel = (k: number) => (k === 54 ? 0 : Math.max(0, k - 6));
const side = (which: 'left' | 'right' | 'small') => picture((k) => g.sideGears((wheel(k) * Math.PI) / 60, which), 55);
const hero = { hero: true, effects: true, glow: true };
const knot = { boss: true, bossClean: true, mite: true, glow: true };
function act(data: g.Data, parts: g.ActorParts, frames: number, first = 0, last = frames) {
  return picture((k) => {
    if (k >= first && k < last) g.actors(data, g.timeline(data, wake(k)), parts);
  }, frames);
}
// At 1.6 s all four entrances converge on exactly the same welding sequence.
const approach = (heart: number) => act({ ...sample, heart }, hero, 27, 0, 26);
function cracks(hp: number) {
  return picture((k) => {
    const a = g.timeline(sample, wake(k));
    const dx = a.hit ? (a.bossF % 2 ? 1 : -1) : 0;
    g.bossCracks(g.BOSS_X + dx, g.DECK, hp);
  }, 48);
}

// Only the topmost tapped part receives the event. Give it the whole strike,
// including damage, plus enough of the empty stage to cover an interrupted run.
// The stage under the actors is shared apart from two cells of reflected light.
function strike(data: g.Data): ArtEntry {
  let plate: g.Grid | undefined;
  return {
    pixel: true,
    frames: 10,
    draw(k) {
      if (k === 9) return;
      if (!plate) {
        const actors = data === win ? [win] : [sample, ...[90, 110, 140].map((heart) => ({ ...sample, heart }))];
        const mask = raster(() => {
          for (const d of actors) {
            for (let f = 0; f < 55; f++) g.actors(d, g.timeline(d, wake(f)));
          }
        });
        const world = raster(() => g.world(sample, g.timeline(sample), 'game'));
        plate = world.map((v, i) => (mask[i] === g.CLEAR ? g.CLEAR : v === g.CLEAR ? 0 : v));
      }
      blit(g.into(plate.slice(), () => g.actors(data, g.timeline(data, undefined, k / 12))));
    },
  };
}
function platform(layout: 'game' | 'scene') {
  return picture((k) => {
    const pos = g.LAMP_A[layout];
    g.chains();
    g.catwalk(pos[0] + 2, k + 1);
    g.lamp(...pos, k + 1);
  }, 2);
}
export const art: FaceArt['art'] = {
  sky,
  stars: picture((k) => g.glass({ ...sample, cond: k ? 'cloudy' : 'clear' }, 'night', ['stars']), 2),
  moon: picture((k) => g.glass({ ...sample, moon: moons[k] as number }, 'night', ['moon']), moons.length),
  clouds: picture((k) => g.glass({ ...sample, cond: 'cloudy' }, darkSky(k), ['clouds']), 2),
  fall: picture((k) => g.glass({ ...sample, cond: k ? 'snow' : 'rain' }, 'day', ['fall']), 2),
  fog: picture((k) => g.glass({ ...sample, cond: 'fog' }, darkSky(k), ['fog']), 2),
  mullions: picture(() => g.glass(sample, 'day', ['mullions'])),
  shafts: picture(() => {
    g.shafts();
    // The shafts only shine on black. Keep the two cells of the glass rim.
    g.P(57, 30, '2');
    g.P(58, 30, '2');
  }),
  // The six spokes line up every twenty frames at three degrees per frame.
  great: picture((k) => g.greatWheel(((wheel(k) % 20) * Math.PI) / 60), 55),
  left: side('left'),
  small: side('small'),
  right: side('right'),
  fixedGears: picture(() => g.sideGears(0)),
  gamePlatform: platform('game'),
  scenePlatform: platform('scene'),
  lamp: picture((k) => g.lamp(...g.LAMP_B, k), 3),
  sleep: act(night, hero, 43),
  sleepKnot: picture(() => g.actors(night, g.timeline(night), knot)),
  fallen: picture(() => g.actors(win, g.timeline(win), knot)),
  victory: act(win, hero, 55),
  collapse: act(win, knot, 55),
  idle: approach(72),
  jog: approach(90),
  run: approach(110),
  sprint: approach(140),
  welding: act(sample, hero, 48, 26),
  knot: act(sample, knot, 48),
  crack: cracks(0.5),
  split: cracks(0.1),
  strike: strike(sample),
  strikeCracked: strike({ ...sample, steps: 5000 }),
  strikeSplit: strike({ ...sample, steps: 8000 }),
  encore: strike(win),
  gameSign: picture((k) => g.sign(['', ''], 16, 64, 5 + k), 2),
  sceneSign: picture((k) => g.sign([''], 46, 60, 9 + k), 2),
  band: picture(g.band),
  weather: picture((k) => g.weatherIcon(g.WEATHER_KEYS[k] as string), g.WEATHER_KEYS.length),
  tube: picture((k) => g.tube(k, false), 4),
  gauge: picture((k) => g.gauge(rate(k), 22, 119, 7), 82),
  pressure: picture((k) => g.gauge(rate(k), 32, 71, 13), 82),
  cell: picture((k) => g.cell(charges[k] as number, 132, 110, 16), charges.length),
  energy: picture((k) => g.cell(charges[k] as number, 124, 59, 25), charges.length),
  seconds: picture((k) => {
    g.escapement(k, 62, 146);
    g.drum(74, 141);
  }, 4),
  gameBar: picture(() => g.bossBar(22, 56, 90, 0)),
  dataBar: picture(() => g.bossBar(50, 86, 62, 0)),
  colon: picture(() => g.colon(g.TIME_Y, 'brass')),
  ambient: picture(() => {
    g.colon(g.TIME_Y, 'outline');
    g.ambientDial();
  }),
};

function font(w: number, h: number, chars: string, draw: (ch: string) => void): BitmapFontArt {
  return {
    cell: [w * g.CELL, h * g.CELL],
    chars,
    draw: (ch) =>
      blit(
        raster(() => draw(ch)),
        w,
        h,
      ),
  };
}
const digits = '0123456789';
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZĄŚŹ ';
const tiny = (k: string, chars: string, shadow: string | null = 'm') =>
  font(6, 12, chars, (ch) => g.text(ch, 0, 2, k, shadow));
// The two upper readouts sit on the moving sky. Give the type a continuous
// enamel backing, as wide as the current number, clear of the window bars.
const enamel = (k: string, chars: string) =>
  font(6, 12, chars, (ch) => {
    g.R(0, 1, 6, 9, '1');
    g.R(0, 10, 6, 1, '4');
    g.glyph(ch, 0, 2, k);
  });
export const fonts: FaceArt['fonts'] = {
  brass: font(16, 26, digits, (ch) => g.digit(ch, 1, 1, 2, 'brass')),
  outline: font(16, 26, digits, (ch) => g.digit(ch, 1, 1, 2, 'outline')),
  mint: font(9, 15, `${digits}-`, (ch) => g.num(ch, 1, 1, 'mint')),
  coral: font(9, 15, digits, (ch) => g.num(ch, 1, 1, 'coral')),
  sign: tiny('w', digits + alphabet, '1'),
  date: tiny('7', digits + alphabet, '1'),
  drum: tiny('w', digits, null),
  ink4: enamel('5', '0'),
  inkw: enamel('w', `${digits}-°`),
  ink5: tiny('5', 'BPM%-°'),
  ink7: tiny('7', `${digits + alphabet}-°`),
  inkd: tiny('d', `${digits}/`),
  inkg: tiny('g', `${digits}%`),
  inkk: tiny('k', `${digits}%FIXEDGOTWNAPR-`),
  inkh: tiny('h', `${digits}LEFTZOS`),
};
