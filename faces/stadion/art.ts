import { arc, at, c, grad, line, radial, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { bolt, clock, heartbeat, ice } from '../shared/sport13.ts';

const violet = '#ab60ff';

function bank(phase?: number) {
  // Individual angled floodlights. The black bevel between adjacent panels
  // stays still as the blue highlights rise and fall.
  at(240, 270, 0, () => {
    c.transform(1, 0, -0.224, 1, 0, 0);
    for (let i = -7; i <= 7; i++) {
      const left = i * 40 - 20;
      const center = left + 20;
      if (phase === undefined) {
        c.fillStyle = grad(center, -218, center, 220, '#000000', '#180938', '#2e12aa', '#00021d');
        c.fillRect(left, -218, 40, 440);
        c.fillStyle = grad(left, 0, left + 40, 0, '#000000a8', '#00000000');
        c.fillRect(left, -218, 40, 440);
      } else {
        const t = phase + i * 0.69;
        const y = 95 + 52 * Math.cos(t);
        const hue = Math.cos(t) * 0.5 + 0.5;
        c.fillStyle = radial(center, y, 124, `rgba(0,127,255,${0.49 + hue * 0.38})`, '#072eff44', '#1711ae00');
        c.fillRect(left, y - 124, 38, 248);
      }
    }
  });
}

function dial() {
  bank();
  c.lineCap = 'round';
  arc(240, 240, 217, -54, 54, '#2e164c', 15);
  bolt(415, 203, 31, '#cb91ff');
  line(380, 227, 448, 227, violet, 1.8);
  line(34, 227, 101, 227, violet, 1.8);
}

function power(level: number) {
  c.lineCap = 'round';
  if (level > 0) arc(240, 240, 217, -54, -54 + level * 5.4, violet, 15);
}

function ambient() {
  arc(240, 240, 209, -50, 50, violet, 2.4);
  for (const x of [57, 70, 407, 420]) line(x - 6, 268, x + 7, 212, ice, 2.5);
  line(193, 425, 287, 425, violet, 3);
}

export const art = {
  etch: etching([
    '#8858ae',
    'M170 82 L176 65 L210 60 L215 77 Z M265 77 L270 60 L304 65 L310 82 Z M195 63 L196 79 M284 79 L285 63 M179 83 L174 95 M301 83 L306 95',
    2.5,
  ]),
  dial,
  ambient,
  meter: { frames: 21, draw: power },
  lights: { frames: 48, draw: (frame: number) => bank((TAU * frame) / 48) },
  heart: heartbeat(67, 204, 33),
};
export const fonts = clock({ width: 93, height: 134, slant: 0.094 });
