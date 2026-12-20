import { at, c, curves, disc, line, rng } from '@watchface/render/paint';
import { alpha } from './teren.ts';

// Origin under the boot. Hip, knee and ski pole follow the carving rhythm.
export function skier(x: number, y: number, scale: number, lean: number, right: boolean, tilt: number) {
  at(x, y, tilt, () => {
    c.scale(right ? scale : -scale, scale);
    c.lineJoin = c.lineCap = 'round';
    const ink = '#fff',
      cool = '#a9ddff',
      lift = lean * 4;
    curves('M-28 1L20 1Q25 1 28 -3', ink, 2.4);
    curves('M-22 -1L22 -2Q25 -3 26 -6', cool, 1.3);
    const hx = -9 + 3 * lean,
      hy = -19 + lift,
      kx = 1.5 + 3 * lean;
    line(hx + 3, hy, kx + 4, -13, cool, 5.5);
    line(kx + 4, -13, 4, -3, cool, 4.1);
    line(6, -2, 9, -2, cool, 3);
    line(hx, hy, kx, -11, ink, 6.6);
    line(kx, -11, -5, -3, ink, 5.1);
    line(-5, -3, -1, -3, ink, 4.6);
    line(hx, hy, 3, hy - 8, ink, 10);
    disc(10, hy - 12, 5.2, ink);
    line(11, hy - 12, 15, hy - 13, '#32445b', 2);
    line(2, hy - 8, -4, hy + 1, ink, 4);
    line(-4, hy + 1, 11, hy + 3, ink, 3.8);
    disc(12, hy + 3, 2.5, ink);
    line(12, hy + 3, -26, hy - 8, ink, 1.5);
    line(4, hy - 8, 16, hy - 3, cool, 3.6);
    line(16, hy - 3, 20, hy - 7, cool, 3.1);
    line(20, hy - 7, -11, hy - 5, cool, 1);
  });
}

export function plume(x: number, y: number, u: number, right: boolean) {
  const r = rng(311);
  for (let i = 0; i < 36; i++) {
    const t = (r() + u * 3) % 1;
    const dx = 12 + t * (24 + r() * 42),
      dy = 4 * t * (1 - t) * (6 + r() * 17);
    disc(x + (right ? -1 : 1) * dx, y - dy - 4 * r(), 1.7 - t, alpha('#ddfaff', 0.96 * (1 - t)));
  }
}
