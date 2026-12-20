import type { BitmapFontArt, FaceArt } from '@watchface/render';
import { c, curves, disc, grad, tech } from '@watchface/render/paint';
import { landscape } from './mountains.js';

const inks = ['#fff6f1', '#f1fffa', '#f9ffff'] as const;
const frost = ['#ffe6f4', '#ddfff9', '#dffbff'] as const;
const twilight = ['#cc85ab', '#63b4ae', '#88a4e7'] as const;

// Give the four slots a fixed advance so even 11:11 keeps the colon centred.
function letter(ch: string, ink: string, dim: boolean, x: number, y: number) {
  c.save();
  c.font = `700 146px ${tech}`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const measure = c.measureText('00:00');
  c.translate(x, y);
  c.scale((dim ? 310 : 307) / measure.width, (dim ? 90 : 94) / measure.actualBoundingBoxAscent);
  if (dim) {
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.strokeText(ch, 0, 0);
  } else {
    c.shadowColor = '#17203870';
    c.shadowBlur = 10;
    c.shadowOffsetY = 3;
    c.fillStyle = ink;
    c.fillText(ch, 0, 0);
  }
  c.restore();
}

function numerals(ink: string, dim: boolean): BitmapFontArt {
  return {
    cell: [82, 116],
    chars: '0123456789',
    draw: (ch) => letter(ch, ink, dim, 41, dim ? 103 : 105),
  };
}

// A small engraving of the lake, drawn separately from the animated scene.
function nocturne(ink: string) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  curves('M233 97 A26 26 0 1 0 257 136 A31 31 0 0 1 233 97Z', `${ink}b8`, 2.2);
  curves('M264 94 Q264 102 257 103 Q264 103 264 112 Q265 103 272 103 Q265 102 264 94', null, 0, ink);
  disc(247, 118, 1.8, ink);

  const slope = grad(104, 0, 379, 0, `${ink}00`, `${ink}ad`, `${ink}cd`, `${ink}00`);
  curves('M104 391 L144 387 L168 388 L202 384 L217 388 L193 393', slope, 2.3);
  curves('M198 368 L243 347 L256 349 L295 310 L314 333 L320 335 L349 359 L379 363', slope, 2.4);
  curves('M267 339 L281 331 L286 332 L295 310 L300 327 L311 339 L299 333 L293 337 L287 332', `${ink}9c`, 1.7);
  curves('M226 385 H302 M245 393 H277 M252 401 H264', slope, 1.9);

  // The stag on the near bank. Leave daylight between the antlers at watch size.
  curves(
    'M147 386 L143 372 L150 362 Q145 353 153 351 L172 349 Q180 345 184 332 L181 327 L190 331 L200 336 L197 339 L191 338 L186 356 L183 361 L181 386 H185 M179 362 Q163 364 157 361 L157 367 L149 374 L151 386 H154 M174 364 L172 386 H176',
    ink,
    2.4,
  );
  curves(
    'M186 329 Q170 318 169 308 M172 316 L163 312 M179 324 L177 309 M189 330 Q186 317 198 308 M191 317 L202 314 M190 319 L187 310',
    ink,
    2,
  );
  c.restore();
}

export function gran(palette: 0 | 1 | 2): FaceArt {
  const ink = inks[palette];
  const thin = frost[palette];
  return {
    art: {
      poster: { crop: [0, 0, 480, 480], draw: () => landscape(c, 0, palette) },
      dots: () => letter(':', ink, false, 240, 191),
      dotsDim() {
        nocturne(twilight[palette]);
        letter(':', thin, true, 240, 282);
      },
    },
    fonts: { dial: numerals(ink, false), dim: numerals(thin, true) },
  };
}
