import { arc, at, c, curves, grad, line, TAU } from '@watchface/render/paint';
import { etching } from '../shared/etching.ts';
import { bolt, clock, colon, footprints, ice, white } from '../shared/sport13.ts';

const inks = ['#0095ff', '#00e944', '#ffe500', '#ff790e', '#ff123c'];
const pulse = 'M135 139H150L157 129L165 146L176 110L184 159L193 128L199 139H210';

function dial() {
  colon(235, 23, 23);
  inks.forEach((color, i) => {
    const a = -67.5 + i * 27;
    arc(240, 240, 198, a + 0.5, a + 26.5, color, 52);
    for (let j = 1; j <= 5; j++) {
      at(240, 240, a + (27 * j) / 6, () => {
        line(0, -213, 0, j === 3 ? -189 : -197, '#000', 2);
      });
    }
  });
  c.lineCap = c.lineJoin = 'round';
  curves(pulse, white, 4.5);
  line(35, 310, 445, 310, white, 2.7);
  line(240, 325, 240, 358, white, 2);
  footprints(91, 340, 37, '#67ff00');
  bolt(283, 340, 39, '#ff8312');
}

// A stylised ridgeline moves under the actual readings, without suggesting
// an invented history of heart readings or a GPS sample.
function horizon(frame: number) {
  const t = (TAU * frame) / 48;
  const ink = grad(0, 369, 0, 478, '#c4ff05', '#59bf00', '#001101');
  c.beginPath();
  const peaks = [412, 387, 391, 389, 426, 403, 409, 392, 404, 390, 384, 406, 388, 381, 383, 375, 380];
  peaks.forEach((v, i) => {
    const x = 60 + i * 22;
    const y = v + 6 * Math.sin(t + i * 0.84) + 2 * Math.cos(2 * t - i * 0.4);
    if (i === 0) c.moveTo(x, y);
    else {
      c.lineTo(x - 13, y + 5 + 7 * Math.sin(t + i * 4));
      c.lineTo(x - 9, y + 10 + 7 * Math.sin(t + i * 4));
      c.lineTo(x, y);
    }
  });
  c.lineTo(430, 380);
  c.lineTo(430, 488);
  c.lineTo(60, 488);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
  c.lineJoin = 'round';
  c.strokeStyle = grad(76, 0, 405, 0, '#74ed0c', '#a9fb03', '#ecff00');
  c.lineWidth = 3.5;
  c.stroke();
}

function needle() {
  c.lineCap = 'round';
  line(240, 67, 240, 27, '#29292980', 9);
  line(240, 67, 240, 27, white, 6);
}
function ambient() {
  colon(235, 23, 19, 0, true);
  inks.forEach((color, i) => {
    arc(240, 240, 191, -59 + i * 24, -37 + i * 24, color, 3);
  });
  line(120, 326, 360, 326, ice, 1.8);
}

export const art = {
  etch: etching(
    ['#407dae', 'M173 380 V370 H192 V380'],
    ['#36945e', 'M201 380 V362 H220 V380'],
    ['#ba9f39', 'M230 380 V354 H249 V380'],
    ['#ba6f38', 'M259 380 V346 H278 V380'],
    ['#a73539', 'M288 380 V338 H307 V380'],
  ),
  dial,
  ambient,
  horizon: { frames: 48, draw: horizon },
  pointer: { pivot: [240, 240] as [number, number], draw: needle },
};
export const fonts = clock({ width: 85, height: 112 });
