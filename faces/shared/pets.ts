import { at, c, curves, disc, grad, rng, TAU } from '@watchface/render/paint';
import { cycle, glow, once, star } from './illustration.ts';

type Eye = [number, number, number, number, number];
// Each eyelid follows the local tilt of the eye. Both edges advance toward a curved lash
// line. A second short blink follows the first one; only the area around the eyes is stored.
export function blink(eyes: Eye[], fur: string, shade: string) {
  return once(23, (t) => {
    const blinkAt = (mid: number, width: number) => Math.max(0, 1 - Math.abs(t - mid) / width);
    const k = Math.sin(Math.max(blinkAt(0.23, 0.18), blinkAt(0.72, 0.15)) * Math.PI * 0.5);
    if (k < 0.01) return;
    for (const [x, y, w, h, angle] of eyes)
      at(x, y, angle, () => {
        c.scale(w, h);
        const lid = 1.44 * (1 - k);
        c.beginPath();
        c.ellipse(0, 0, 1.12, 1.1, 0, 0, TAU);
        c.clip();
        const p = grad(0, -1, 0, 1, shade, fur, shade);
        c.lineCap = 'round';
        for (const sign of [-1, 1]) {
          c.beginPath();
          c.moveTo(-1.3, 1.35 * sign);
          c.lineTo(-1.3, 0.28 + lid * sign);
          c.quadraticCurveTo(0, -0.34 + lid * sign, 1.3, 0.28 + lid * sign);
          c.lineTo(1.3, 1.35 * sign);
          c.closePath();
          c.fillStyle = p;
          c.fill();
        }
        c.beginPath();
        c.moveTo(-1.06, 0.17 - lid);
        c.quadraticCurveTo(0, -0.24 - lid, 1.06, 0.17 - lid);
        c.lineWidth = 0.16;
        c.strokeStyle = '#1c0c07';
        c.stroke();
        const hair = rng(225);
        for (let j = 0; j < 68; j++) {
          const xx = hair() * 2 - 1,
            yy = hair() * 2 - 1;
          if (Math.abs(yy) < lid + 0.16) continue;
          c.beginPath();
          c.moveTo(xx, yy);
          c.lineTo(xx + 0.08, yy - 0.1);
          c.lineWidth = 0.035;
          c.strokeStyle = j % 2 ? '#ffcd8825' : '#3e150b2e';
          c.stroke();
        }
      });
  });
}

// A separate one-shot reaction for a tap on the portrait.
export function affection(x: number, y: number, spread: number) {
  return once(26, (t) => {
    for (const [i, dx] of [-1, 1, 0].entries()) {
      const a = Math.max(0, Math.min(1, (t - i * 0.075) / 0.84));
      if (a <= 0 || a >= 1) continue;
      at(x + dx * (spread + a * 28) + 7 * Math.sin(a * TAU), y - 84 * a + 0.5 * spread * Math.abs(dx), dx * 16, () => {
        const s = Math.min(1, a * 6) * (1 + 0.17 * Math.sin(a * TAU * 1.5));
        c.scale(s, s);
        c.globalAlpha = Math.min(1, 4 * (1 - a));
        glow(0, -3, 26, '#ff815445');
        curves(
          'M0 11 C-5 7 -18 -3 -12 -11 Q-7 -17 0 -10 Q7 -17 12 -11 C18 -3 5 7 0 11Z',
          '#81261e',
          1.8,
          grad(0, -12, 0, 11, '#ff9877', '#ff4249'),
        );
        disc(-7, -8, 2, '#fff5bf');
      });
    }
  });
}

export function lights(points: [number, number][], color: string) {
  return cycle(24, (t) => {
    points.forEach(([x, y], i) => {
      const u = TAU * (t + i * 0.38);
      const r = 2.2 + 1.6 * Math.cos(u * 2);
      const px = x + Math.sin(u) * 6,
        py = y + Math.cos(u) * 4;
      glow(px, py, 4 * r, `${color}76`);
      star(px, py, 1.6 * r, color);
    });
  });
}
