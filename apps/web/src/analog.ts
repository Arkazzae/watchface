// Original artwork for the six analog previews. Each visible dial keeps its own
// plate and hand sprites. Dropping the renderer releases those canvases.
import type { PreviewId, Prototype } from '../lib/upcoming.ts';

type Paint = string | CanvasGradient | CanvasPattern;
type Stop = string | [number, string];
interface Reading {
  h: number;
  m: number;
  s: number;
  day: number;
  time: number;
  pose: boolean;
  chrono: number;
  hole: number;
}
interface Artwork {
  plate: (dim: boolean) => void;
  draw: (reading: Reading) => void;
  dim: (reading: Reading) => void;
}

const signature = new Path2D(
    'M155.4 -85.4 L38.2 -453.9 L66 -522 L131.8 -489.1 L286.5 -134.7 Z M191.5 -129.1 L344.3 -484.1 L397 -522 L411.7 -458.8 L292.6 -91.1 Z M486.4 -85.4 L369.2 -453.9 L397 -522 L462.8 -489.1 L617.5 -134.7 Z M522.5 -129.1 L675.3 -484.1 L728 -522 L742.7 -458.8 L623.6 -91.1 Z M139.5 -82 A92 92 0 1 1 323.5 -82 A92 92 0 1 1 139.5 -82 Z M470.5 -82 A92 92 0 1 1 654.5 -82 A92 92 0 1 1 470.5 -82 Z M204.5 -82 A27 27 0 1 0 258.5 -82 A27 27 0 1 0 204.5 -82 Z M535.5 -82 A27 27 0 1 0 589.5 -82 A27 27 0 1 0 535.5 -82 Z M1140 0Q1135 -20 1132.5 -43.5Q1130 -67 1130 -100H1126V-343Q1126 -386 1102.5 -408.5Q1079 -431 1031 -431Q983 -431 955.0 -413.0Q927 -395 921 -361H809Q817 -433 876.0 -476.5Q935 -520 1035 -520Q1138 -520 1190.0 -473.0Q1242 -426 1242 -335V-100Q1242 -77 1245.5 -52.5Q1249 -28 1256 0ZM963 10Q886 10 840.0 -28.5Q794 -67 794 -132Q794 -202 844.0 -242.0Q894 -282 986 -296L1149 -322V-244L1005 -222Q958 -215 934.5 -196.5Q911 -178 911 -144Q911 -113 933.0 -96.5Q955 -80 995 -80Q1051 -80 1088.5 -108.0Q1126 -136 1126 -177L1140 -101Q1120 -47 1074.5 -18.5Q1029 10 963 10ZM1545 10Q1453 10 1409.5 -33.5Q1366 -77 1366 -162V-626L1483 -670V-160Q1483 -122 1503.5 -103.5Q1524 -85 1569 -85Q1586 -85 1600.0 -88.0Q1614 -91 1625 -95V-2Q1613 3 1592.0 6.5Q1571 10 1545 10ZM1266 -417V-510H1625V-417ZM1895 10Q1819 10 1761.5 -24.0Q1704 -58 1670.5 -118.5Q1637 -179 1637 -256Q1637 -333 1670.5 -392.5Q1704 -452 1761.5 -486.0Q1819 -520 1894 -520Q1957 -520 2006.5 -496.5Q2056 -473 2088.5 -431.5Q2121 -390 2130 -334H2018Q2007 -376 1975.0 -400.5Q1943 -425 1896 -425Q1854 -425 1823.0 -404.5Q1792 -384 1775.5 -345.5Q1759 -307 1759 -256Q1759 -204 1775.5 -165.5Q1792 -127 1823.5 -106.0Q1855 -85 1897 -85Q1943 -85 1975.5 -109.0Q2008 -133 2018 -176H2130Q2121 -120 2088.0 -78.5Q2055 -37 2005.5 -13.5Q1956 10 1895 10ZM2189 0V-720H2307V0ZM2549 0V-324Q2549 -374 2524.0 -398.5Q2499 -423 2451 -423Q2409 -423 2376.0 -404.5Q2343 -386 2325.0 -352.5Q2307 -319 2307 -275L2294 -397Q2319 -453 2370.0 -486.5Q2421 -520 2490 -520Q2573 -520 2619.5 -473.5Q2666 -427 2666 -350V0ZM2793 0V-562Q2793 -643 2838.5 -686.5Q2884 -730 2975 -730Q2995 -730 3009.0 -728.0Q3023 -726 3034 -722V-631Q3027 -634 3016.0 -635.5Q3005 -637 2991 -637Q2949 -637 2929.5 -617.0Q2910 -597 2910 -559V0ZM2698 -417V-510H3023V-417ZM3365 0Q3360 -20 3357.5 -43.5Q3355 -67 3355 -100H3351V-343Q3351 -386 3327.5 -408.5Q3304 -431 3256 -431Q3208 -431 3180.0 -413.0Q3152 -395 3146 -361H3034Q3042 -433 3101.0 -476.5Q3160 -520 3260 -520Q3363 -520 3415.0 -473.0Q3467 -426 3467 -335V-100Q3467 -77 3470.5 -52.5Q3474 -28 3481 0ZM3188 10Q3111 10 3065.0 -28.5Q3019 -67 3019 -132Q3019 -202 3069.0 -242.0Q3119 -282 3211 -296L3374 -322V-244L3230 -222Q3183 -215 3159.5 -196.5Q3136 -178 3136 -144Q3136 -113 3158.0 -96.5Q3180 -80 3220 -80Q3276 -80 3313.5 -108.0Q3351 -136 3351 -177L3365 -101Q3345 -47 3299.5 -18.5Q3254 10 3188 10ZM3780 10Q3704 10 3646.5 -24.0Q3589 -58 3555.5 -118.5Q3522 -179 3522 -256Q3522 -333 3555.5 -392.5Q3589 -452 3646.5 -486.0Q3704 -520 3779 -520Q3842 -520 3891.5 -496.5Q3941 -473 3973.5 -431.5Q4006 -390 4015 -334H3903Q3892 -376 3860.0 -400.5Q3828 -425 3781 -425Q3739 -425 3708.0 -404.5Q3677 -384 3660.5 -345.5Q3644 -307 3644 -256Q3644 -204 3660.5 -165.5Q3677 -127 3708.5 -106.0Q3740 -85 3782 -85Q3828 -85 3860.5 -109.0Q3893 -133 3903 -176H4015Q4006 -120 3973.0 -78.5Q3940 -37 3890.5 -13.5Q3841 10 3780 10ZM4295 10Q4215 10 4155.5 -24.0Q4096 -58 4062.5 -118.0Q4029 -178 4029 -256Q4029 -334 4062.5 -393.5Q4096 -453 4155.5 -486.5Q4215 -520 4293 -520Q4368 -520 4423.5 -488.5Q4479 -457 4509.5 -400.5Q4540 -344 4540 -267Q4540 -254 4539.0 -242.5Q4538 -231 4536 -220H4104V-304H4449L4423 -277Q4423 -353 4388.5 -392.0Q4354 -431 4292 -431Q4225 -431 4186.0 -385.0Q4147 -339 4147 -255Q4147 -171 4186.0 -125.0Q4225 -79 4296 -79Q4338 -79 4369.5 -95.5Q4401 -112 4415 -145H4526Q4501 -73 4441.5 -31.5Q4382 10 4295 10Z',
  ),
  monogram = new Path2D(
    'M155.4 -89.2 L38.4 -453.8 L66 -522 L131.9 -489.3 L286.3 -138.9 Z M191.7 -133.2 L344.2 -484.3 L397 -522 L411.5 -458.7 L292.6 -94.9 Z M486.4 -89.2 L369.4 -453.8 L397 -522 L462.9 -489.3 L617.3 -138.9 Z M522.7 -133.2 L675.2 -484.3 L728 -522 L742.5 -458.7 L623.6 -94.9 Z M135.5 -86 A96 96 0 1 1 327.5 -86 A96 96 0 1 1 135.5 -86 Z M466.5 -86 A96 96 0 1 1 658.5 -86 A96 96 0 1 1 466.5 -86 Z M203.5 -86 A28 28 0 1 0 259.5 -86 A28 28 0 1 0 203.5 -86 Z M534.5 -86 A28 28 0 1 0 590.5 -86 A28 28 0 1 0 534.5 -86 Z',
  );
const TAU = Math.PI * 2,
  deg = Math.PI / 180;
export function analog(target: HTMLCanvasElement, model: Prototype, dim: boolean) {
  let c: CanvasRenderingContext2D, scale: number;
  function group(fn: () => void) {
    c.save();
    fn();
    c.restore();
  }
  function move(x: number, y: number, angle: number, fn: () => void) {
    group(() => {
      c.translate(x, y);
      c.rotate(angle * deg);
      fn();
    });
  }
  const turn = (a: number, fn: () => void) => move(0, 0, a, fn);
  function disk(x: number, y: number, r: number) {
    const p = new Path2D();
    p.arc(x, y, r, 0, TAU);
    return p;
  }
  function box(x: number, y: number, w: number, h: number) {
    const p = new Path2D();
    p.rect(x, y, w, h);
    return p;
  }
  function shape(path: string | Path2D, fill: Paint | null, stroke?: Paint | null, width = 1) {
    const p = typeof path === 'string' ? new Path2D(path) : path;
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(p);
    }
  }
  function circ(x: number, y: number, r: number, fill: Paint | null, stroke?: Paint | null, w?: number) {
    shape(disk(x, y, r), fill, stroke, w);
  }
  function line(x1: number, y1: number, x2: number, y2: number, stroke: Paint, w: number) {
    const p = new Path2D();
    p.moveTo(x1, y1);
    p.lineTo(x2, y2);
    shape(p, null, stroke, w);
  }
  function grad(g: CanvasGradient, colors: Stop[]) {
    for (const [i, stop] of colors.entries()) {
      if (Array.isArray(stop)) g.addColorStop(...stop);
      else g.addColorStop(i / (colors.length - 1), stop);
    }
    return g;
  }
  function lin(x: number, y: number, u: number, v: number, ...colors: Stop[]) {
    return grad(c.createLinearGradient(x, y, u, v), colors);
  }
  function rad(x: number, y: number, r: number, ...colors: Stop[]) {
    return grad(c.createRadialGradient(x, y, 0, x, y, r), colors);
  }
  function cast(x: number, y: number, r: number, col: string, draw: () => void) {
    group(() => {
      c.shadowColor = col;
      c.shadowOffsetX = scale * x;
      c.shadowOffsetY = scale * y;
      c.shadowBlur = scale * r;
      draw();
    });
  }
  function stamp(
    x: number,
    y: number,
    s: string,
    w: number,
    h: number,
    font: string | number,
    color: Paint,
    track = 0,
  ) {
    group(() => {
      c.translate(x, y);
      c.font = `${font} 50px Arial, sans-serif`;
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
      c.fillStyle = color;
      const metrics = c.measureText('H'),
        width = [...s].reduce((a, l) => a + c.measureText(l).width, 0) + track * (s.length - 1);
      c.scale(w / width, h / (metrics.actualBoundingBoxAscent || 35));
      let u = -width / 2;
      for (const l of s) {
        c.fillText(l, u, 0);
        u += c.measureText(l).width + track;
      }
    });
  }
  function clip(path: string | Path2D, draw: () => void) {
    group(() => {
      c.clip(typeof path === 'string' ? new Path2D(path) : path);
      draw();
    });
  }
  function texture(r: number, n: number, opacity: number) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const tc = tile.getContext('2d') as CanvasRenderingContext2D,
      d = tc.createImageData(256, 256);
    let v = 41;
    for (let i = 0; i < d.data.length; i += 4) {
      v = (Math.imul(v, 1664525) + 1013904223) >>> 0;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v >>> 24;
      d.data[i + 3] = 255;
    }
    tc.putImageData(d, 0, 0);
    group(() => {
      c.scale(n, n);
      c.globalAlpha = opacity;
      c.globalCompositeOperation = 'overlay';
      circ(0, 0, r / n, c.createPattern(tile, 'repeat'));
    });
  }
  const functions = {} as Record<PreviewId, Artwork>;
  const layers = new Map<string, { sprite: HTMLCanvasElement; shade: HTMLCanvasElement; left: number; top: number }>();
  function canvas(w: number, h: number) {
    const t = document.createElement('canvas');
    t.width = Math.ceil(w);
    t.height = Math.ceil(h);
    return t;
  }
  // Render each hand once. A softly blurred silhouette is offset in screen space, independent of the rotation.
  function hand(
    key: string,
    paint: () => void,
    x: number,
    y: number,
    angle: number,
    w: number,
    above: number,
    below: number,
    dx: number,
    dy: number,
    blur: number,
    color: string,
  ) {
    const z = 2.65;
    let layer = layers.get(key);
    if (!layer) {
      const ctx = c,
        old = scale,
        pad = Math.ceil(blur * 2 + 2),
        left = w + pad,
        top = above + pad;
      const sprite = canvas(left * 2 * z, (top + below + pad) * z),
        shade = canvas(sprite.width, sprite.height);
      c = sprite.getContext('2d') as CanvasRenderingContext2D;
      scale = z;
      c.scale(z, z);
      c.translate(left, top);
      paint();
      c = shade.getContext('2d') as CanvasRenderingContext2D;
      c.shadowColor = color;
      c.shadowOffsetX = shade.width;
      c.shadowBlur = blur * z;
      c.drawImage(sprite, -shade.width, 0);
      layer = { sprite, shade, left, top };
      layers.set(key, layer);
      scale = old;
      c = ctx;
    }
    const { sprite, shade, left, top } = layer;
    for (const img of [shade, sprite]) {
      const shadow = img === shade;
      move(x + (shadow ? dx : 0), y + (shadow ? dy : 0), angle, () =>
        c.drawImage(img, -left, -top, img.width / z, img.height / z),
      );
    }
  }
  function metalCap(radius: number, shade = '#181822') {
    circ(
      0,
      0,
      radius,
      lin(-radius, -radius, radius, radius, '#232128', '#c1c2c5', '#fdfdfc', '#545258', '#aeacaa'),
      shade,
      0.48,
    );
    circ(0, 0, radius * 0.61, rad(-radius * 0.23, -radius * 0.34, radius, '#fff', '#575459', '#181719', '#979994'));
  }
  function rect(x: number, y: number, w: number, h: number, r = 0) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    return p;
  }
  function radial(n: number, draw: (i: number) => void) {
    for (let i = 0; i < n; i++) turn((i * 360) / n, () => draw(i));
  }
  function arcLine(a: number, b: number, r: number, width: number, col: Paint) {
    const p = new Path2D();
    p.arc(0, 0, r, (a - 90) * deg, (b - 90) * deg);
    shape(p, null, col, width);
  }
  function sweep(start: number, ...colors: Stop[]) {
    return grad(c.createConicGradient(start * deg, 0, 0), colors);
  }
  function seal(y: number, w: number, tone: Paint, accent = tone, mark = false) {
    const ratio = w / (mark ? 788.6 : 4540);
    move(0, y, 0, () => {
      c.scale(ratio, ratio);
      c.translate(mark ? -390.5 : -2270, mark ? 265 : 362);
      shape(mark ? monogram : signature, tone);
      circ(562.5, mark ? -86 : -82, mark ? 28 : 27, accent);
    });
  }
  function tag(text: string, y: number, width: number, h: number, color: Paint, spacing = 14, weight = 600) {
    stamp(0, y + h / 2, text, width, h, weight, color, spacing);
  }
  function well(x: number, y: number, r: number, stroke: Paint, fill: Paint | null, blur = 4) {
    cast(0, 1.9, blur, '#0009', () => circ(x, y, r, fill, stroke, 1.7));
  }
  function engine(r: number, bright = false) {
    const rings = c.createRadialGradient(0, 0, 0, 0, 0, r);
    const count = Math.floor(r / (bright ? 3.5 : 2.6));
    for (let i = 0; i < count; i++) {
      rings.addColorStop(i / count, bright ? '#3c37350a' : '#0202082f');
      rings.addColorStop((i + 0.48) / count, bright ? '#ffffff36' : '#ffffff09');
    }
    circ(0, 0, r, rings);
  }
  function cap(r: number, col: Paint, edge: Paint, core: Paint) {
    circ(0, 0, r, col, edge, 0.85);
    circ(0, 0, r * 0.39, '#17171a', '#ffffff38', 0.7);
    circ(0, 0, r * 0.24, core);
  }
  function ground(r: number, colors: Stop[], shade = 0.66) {
    circ(0, 0, r + 2, lin(-0.3 * r, -r, 0.25 * r, r, ...colors));
    circ(0, 0, r + 2, rad(0, 0, r, '#0000', [0.77, '#00000000'], [0.93, '#00000015'], `rgba(0,0,0,${shade})`));
    texture(r + 1, 0.78, 0.085);
  }
  function tickRing(
    n: number,
    outer: number,
    major: number,
    minor: number,
    w1: number,
    w2: number,
    f1: Paint,
    f2: Paint,
  ) {
    radial(n, (i) => {
      const a = i % 5 === 0;
      line(0, -outer, 0, -outer + (a ? major : minor), a ? f1 : f2, a ? w1 : w2);
    });
  }
  const steel = () =>
    sweep(-25, '#4e5056', '#fbfcfe', '#94979a', '#f7f9fa', '#777a81', '#2d3034', '#dddfe1', '#4e5056');

  const figures: Record<string, string> = {
    0: 'M-.34 -.43H.34Q.43 -.43 .43 -.33V.33Q.43 .43 .34 .43H-.34Q-.43 .43 -.43 .33V-.33Q-.43 -.43 -.34 -.43Z',
    1: 'M0 -.5V.5',
    2: 'M-.43 -.23V-.32Q-.43 -.43 -.32 -.43H.31Q.43 -.43 .43 -.31V-.16Q.43 -.11 .29 -.07L-.3 .09Q-.43 .13 -.43 .24V.43H.5',
    3: 'M-.43 -.24V-.32Q-.43 -.43 -.32 -.43H.31Q.43 -.43 .43 -.32V-.1Q.43 0 .32 0H-.18H.32Q.43 0 .43 .1V.33Q.43 .43 .32 .43H-.32Q-.43 .43 -.43 .32V.23',
    4: 'M.23 .5V-.43H-.04L-.47 .19H.5',
    5: 'M.47 -.43H-.4V-.04H.29Q.43 -.04 .43 .08V.31Q.43 .43 .32 .43H-.33Q-.43 .43 -.43 .32V.24',
    6: 'M.42 -.24V-.32Q.42 -.43 .33 -.43H-.33Q-.43 -.43 -.43 -.32V.32Q-.43 .43 -.32 .43H.33Q.43 .43 .43 .32V.08Q.43 -.02 .33 -.02H-.42',
    7: 'M-.41 -.24V-.43H.43L-.02 .46',
    8: 'M.29 0H-.29Q-.41 0 -.41 -.1V-.31Q-.41 -.43 -.29 -.43H.29Q.41 -.43 .41 -.31V-.1Q.41 0 .29 0H-.29Q-.43 0 -.43 .12V.31Q-.43 .43 -.32 .43H.32Q.43 .43 .43 .32V.12Q.43 0 .29 0',
  };
  function chronoNumber(
    str: number,
    x: number,
    y: number,
    height: number,
    width: number,
    col: Paint,
    thickness = 0.16,
  ) {
    const digits = String(str).split(''),
      advance: number[] = digits.map((i) => (i === '1' ? 0.3 : 1.13)),
      total = advance.reduce((a, b) => a + b);
    let pos = -total / 2;
    digits.forEach((v, i) => {
      const step = advance[i] as number;
      move(x + (pos + step / 2) * width, y, v === '9' ? 180 : 0, () => {
        c.scale(width, height);
        c.lineJoin = 'round';
        shape(figures[v === '9' ? '6' : v] as string, null, col, thickness);
      });
      pos += step;
    });
  }

  function raceCounter(x: number, y: number, r: number, idx: 0 | 1 | 2) {
    move(x, y, 0, () => {
      well(0, 0, r, steel(), '#070708', 3);
      circ(0, 0, r - 2.8, rad(0, -r * 0.55, 1.63 * r, '#2d3237', '#17191d', '#1b191e'));
      circ(
        0,
        0,
        r - 3,
        sweep(-42, '#04050732', '#eeeeff27', '#0909104f', '#4e546739', '#10111764', '#fcffff12', '#04050732'),
      );
      engine(r - 6);
      circ(0, 0, r - 1, null, rad(0, 0, r, '#0000', [0.78, '#0000'], '#0202099c'), 6);
      const count = ([30, 60, 24] as const)[idx],
        interval = ([5, 5, 2] as const)[idx];
      radial(count, (i) => {
        const big = i % interval === 0;
        line(0, -r + 4, 0, -r + (big ? 17 : idx === 1 ? 9.5 : 12), big ? '#f9f8f6' : '#bcbcc2', big ? 2.45 : 1.55);
      });
      const marks = (
        [
          [
            [30, 0, -50],
            [20, -37, 22],
            [10, 38, 22],
          ],
          [
            [60, 0, -50],
            [40, -37, 22],
            [20, 37, 22],
          ],
          [
            [12, 0, -45],
            [9, -45, 3],
            [3, 45, 3],
          ],
        ] as const
      )[idx];
      for (const [v, a, b] of marks) chronoNumber(v, a, b, 15, 15.7, '#f4f3f5');
      circ(0, 0, 13, '#0005');
    });
  }
  function rallyPlate(dim: boolean) {
    if (!dim) ground(276, ['#19232c', '#252a31', '#17191f', '#100e12', '#0e0d10'], 0.61);
    tickRing(60, 269, 15, 10, 5.6, 2.1, dim ? '#9ca8a7' : '#f1f2f2', dim ? '#475051' : '#cecdcd');
    const labels: [number, number, number, number][] = [
      [11, -106, -186, 54],
      [1, 109, -186, 50],
      [2, 184, -109, 46],
      [3, 222, 2, 47],
      [4, 184, 108, 49],
      [5, 106, 187, 45],
      [7, -108, 187, 45],
      [8, -184, 108, 45],
      [9, -222, 2, 46],
      [10, -182, -112, 41],
    ];
    for (const [v, x, y, w] of labels) {
      if (dim) {
        chronoNumber(v, x, y, 47, w, '#c7cecb', 0.105);
        continue;
      }
      cast(1.7, 3.8, 4, '#05050ad9', () => chronoNumber(v, x, y + 1, 47, w, '#941827', 0.216));
      chronoNumber(v, x, y, 47, w, '#e54952', 0.197);
      chronoNumber(v, x, y - 0.8, 47, w, '#fff6f0', 0.153);
    }
    shape('M-19 238L0 210L19 238Z', dim ? '#ac434d' : '#fff4ee', '#b9313c', 2.4);
    if (dim) {
      for (const x of [-7, 7]) line(x, -235, x, -197, '#bf3942', 7);
      return;
    }
    cast(1, 2.5, 2.2, '#000a', () => {
      for (const x of [-9, 9])
        move(x, -215, 0, () => {
          shape('M-7 -22H7L5 22H-5Z', lin(-8, 0, 8, 2, '#992239', '#fa4655', '#fe6167', '#9f1f35'), '#370e17', 1);
          line(-4, -21, -3, 20, '#ffb7af', 1);
        });
    });
    seal(-151, 158, '#f8f8f9', '#ee223e');
    tag('RALLY', -122, 68, 11.8, '#d7d7da', 23);
    raceCounter(0, 110, 73, 2);
    raceCounter(-105, -20, 81.5, 0);
    raceCounter(106, -20, 81.5, 1);
    shape(rect(-21, 147, 42, 49, 3), lin(-21, 147, 20, 196, '#070709', '#606067', '#111215', '#c1c3c4'), '#0b0b0d', 2);
    shape(
      rect(-17, 151, 34, 41, 1.5),
      lin(-8, 151, -4, 190, '#939294', '#ecece9', '#f6f5f2', '#d5d4cf'),
      '#222225',
      1.8,
    );
  }

  function vHands(length: number, hour: boolean) {
    const w = hour ? 13 : 10.45;
    const p =
      'M0 -' +
      length +
      'L-' +
      w +
      ' -' +
      (length - 28) +
      'L-' +
      (w - 1.6) +
      ' -9L0 5L' +
      (w - 1.6) +
      ' -9L' +
      w +
      ' -' +
      (length - 28) +
      'Z';
    shape(p, lin(-w, 0, w, 0, '#1c1e23', '#e9edee', '#f5f5f2', '#b6bac0', '#28292d'), '#111218', 2.7);
    clip(p, () =>
      shape(box(-w + 3, -length + 7, 2 * w - 6, length - 25), lin(0, -length, 0, -12, '#fff', '#e8ebea', '#fefefc')),
    );
    line(-w + 1.5, -length + 28, -w + 2, -12, '#9b9b9e', 1.2);
    const cut = hour ? 68 : 91;
    line(-w, -cut, w, -cut, '#232227', 3.2);
    circ(0, 0, 11.8, '#373539', '#151414', 1);
  }
  function vSub(col: Paint, len: number) {
    shape(`M-1.55 0L-.85 -${len}H.85L1.55 0Z`, col);
    circ(0, 0, 10.1, col, '#0006', 0.7);
    metalCap(4.4);
  }
  function vSecond() {
    shape('M-.65 -258H.65L2.3 -5H-2.3Z', lin(-2, 0, 2, 0, '#901527', '#fa3d53', '#811125'));
    const p = new Path2D();
    p.roundRect(-6.88, 12, 13.76, 62, 6);
    shape(p, lin(-7, 0, 7, 0, '#8e162a', '#f13647', '#c22136'), '#7d1129', 0.92);
    line(0, 3, 0, 18, '#c42e44', 5);
    circ(0, 0, 10.1, '#c83248', '#fd4963', 0.66);
    metalCap(4.8);
  }
  functions.rally = {
    plate: rallyPlate,
    dim({ h, m }) {
      for (const [a, w, len] of [
        [h, 15, 156],
        [m, 11, 220],
      ] as const)
        turn(a, () => {
          shape(`M-${w / 2} -14V-${len - 21}L0 -${len}L${w / 2} -${len - 21}V-14Z`, '#e7e8e4', '#000', 2);
          line(-w / 2, -64, w / 2, -64, '#000', 3);
        });
      circ(0, 0, 7, '#d03e4b');
    },
    draw({ h, m, s, day, chrono, pose }) {
      stamp(0, 186, String(day), day < 10 ? 11.2 : 24.6, 30, '500', '#141419');
      for (const [x, y, a, l] of [
        [-105, -20, Math.floor(chrono / 60) * 12, 81],
        [106, -20, s, 81],
        [0, 110, chrono / 120, 67],
      ] as const)
        hand(`v${x}`, () => vSub(x === 106 ? '#eeeef1' : '#ce2844', l), x, y, a, 12, l + 2, 12, 1.5, 2.4, 2.8, '#0009');
      hand('v-h', () => vHands(165, true), 0, 0, h, 17, 168, 16, 2, 5, 5, '#000e');
      hand('v-m', () => vHands(232, false), 0, 0, m, 15, 236, 16, 1.5, 5, 5, '#000b');
      hand('v-c', vSecond, 0, 0, pose ? 341.4 : chrono * 6, 14, 261, 78, 2, 4, 4, '#000c');
    },
  };

  const blackDigits = {
    12: 'M-54 -24L-38 -34H-25V34H-42V-14L-54 -8Z M-17 -22Q-3 -38 25 -34C60 -30 60 2 28 7Q5 11 4 18H52V34H-17C-17 1 4 -2 23 -6C41 -10 32 -22 14 -19Q1 -18 -6 -11Z',
    3: 'M-36 -23C-17 -40 31 -40 35 -17Q37 -6 25 0C48 13 32 35 1 35Q-24 35 -37 22L-26 10Q-16 20 3 19C22 19 24 7 3 7H-11V-6H3C24 -6 20 -20 1 -19Q-16 -19 -25 -11Z',
    6: 'M33 -22L21 -11Q15 -20 1 -20Q-17 -21 -21 -4C-8 -14 36 -14 37 10C39 42 -36 48 -38 5C-41 -33 7 -47 33 -22Z M-20 11C-20 21 18 23 18 11C18 1 -20 2 -20 11Z',
  };
  function darkHours(dim: boolean) {
    for (const [v, x, y] of [
      [12, 0, -232],
      [3, 232, 0],
      [6, 0, 232],
      [9, -232, 0],
    ] as const)
      move(x, y, v === 9 ? 180 : 0, () => {
        const p = new Path2D(blackDigits[v === 9 ? 6 : v]);
        if (dim) {
          shape(p, null, '#9b9fa6', 2.4);
          return;
        }
        cast(1, 5, 6, '#000d', () => shape(p, '#080909', '#121315', 2.2));
        move(0, v === 9 ? -2 : 2, 0, () => shape(p, '#121315'));
        const dir = v === 9 ? -1 : 1;
        shape(
          p,
          lin(-6, -38 * dir, 7, 39 * dir, '#777a7b', '#686a6b', '#56585c', '#54565a'),
          lin(0, -34 * dir, 0, 34 * dir, '#a5a6a6', '#454749', '#222427'),
          1.2,
        );
      });
    radial(60, (j) => {
      if (j === 2 || j === 58 || j % 15 === 0 || j % 15 === 1 || j % 15 === 14) return;
      if (j % 5) {
        line(0, -273, 0, -254, dim ? '#393d41' : '#626369', 2.25);
        return;
      }
      if (!dim) cast(1, 3, 4.4, '#000c', () => shape(rect(-10, -270, 20, 68, 1.3), '#232529', '#101114', 1.65));
      for (const x of [-5, 5])
        shape(
          box(x - 3.1, -269, 6.2, 66.1),
          dim ? '#7a8084' : lin(x - 4, 0, x + 4, 0, '#939697', '#65686a', '#585a5c', '#373a3d'),
        );
    });
  }
  function subGraph(x: number, y: number, r: number, n: number, vals: (number | string)[]) {
    move(x, y, 0, () => {
      const large = n === 60;
      if (large) {
        cast(0, 2, 7, '#000d', () =>
          circ(0, 0, r + 8, lin(-54, -75, 46, 81, '#36383a', '#25272a', '#17191b'), '#101112', 2),
        );
        circ(0, 0, r + 3, '#151619', '#383a3c', 1);
      }
      circ(0, 0, r, rad(-9, -12, r + 25, '#1c1e21', '#232529', '#141619'), '#101214', 0.95);
      circ(0, 0, r, sweep(-20, '#ffffff00', '#ffffff10', '#ffffff00', '#ffffff0e', '#ffffff00'));
      engine(r - 4);
      radial(n, (j) => {
        const major = j % (n === 24 ? 2 : 5) === 0;
        line(0, -r + 2, 0, -r + (major ? 12 : 8), major ? '#96999b' : '#67696b', major ? 2.8 : 1.9);
      });
      vals.forEach((v, i) => {
        const a = (i * TAU) / vals.length,
          d = r - (large ? 21 : 18);
        stamp(
          Math.sin(a) * d,
          -Math.cos(a) * d + (large ? 6 : 5),
          String(v),
          String(v).length === 1 ? 10 : large ? 23 : n === 24 ? 16.8 : 21,
          large ? 12.4 : 10.1,
          '600',
          large ? '#989b9d' : '#8c8f92',
        );
      });
    });
  }
  function graphitePlate(dim: boolean) {
    if (!dim) ground(290, ['#2d2f32', '#25272a', '#1a1b1e'], 0.48);
    darkHours(dim);
    if (dim) return;
    subGraph(-105, 0, 56, 30, [30, 5, 10, 15, 20, 25]);
    subGraph(105, 0, 56, 24, [24, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22]);
    subGraph(0, 106, 78, 60, ['60', '05', 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
    cast(0.3, 1, 1.4, '#000b', () => tag('GRAPHITE', -127, 175, 21, '#878a8b', 15, 700));
    tag('CHRONO', -98, 90, 10.5, '#747679', 14);
    move(137, 82, 30, () => {
      shape(rect(-20, -16.5, 40, 33, 1.7), lin(0, -17, 0, 17, '#070708', '#323437', '#616365'));
      shape(rect(-17.5, -14, 35, 28, 1.5), lin(0, -14, 0, 13, '#07080a', '#15171a', '#212225'));
    });
  }
  function blackHand(len: number) {
    shape('M-8 2V-46H8V2Z', '#323538', '#151618', 1.4);
    const p = `M-11 -41L-15 -${len - 42}L0 -${len}L15 -${len - 42}L11 -41Z`;
    shape(p, lin(0, -len, 0, -43, '#a1a2a3', '#7c7f82', '#717477'), '#1a1b1c', 1.1);
    clip(p, () => shape(box(0, -len, 19, len), lin(0, -len, 0, -43, '#676b70', '#55585c', '#616466')));
    line(0, -len + 1, 0, -41, '#cdcece55', 1);
    circ(0, 0, 15, lin(-11, -9, 12, 10, '#47484a', '#232425'), '#141415', 0.88);
  }
  function blackCounter() {
    shape('M-2.7 0L-1.6 -43L0 -50L1.6 -43L2.7 0Z', '#a0a2a3');
    cap(9.2, '#4e5154', '#121315', '#111214');
  }
  function blackSweep() {
    line(0, -221, 0, 71, '#515558', 4.1);
    line(0, -221, 0, -174, '#c1c5c6', 4.2);
    cap(9.7, '#444648', '#242526', '#151619');
  }
  functions.graphite = {
    plate: graphitePlate,
    dim({ h, m }) {
      for (const [a, l, w] of [
        [h, 144, 12],
        [m, 211, 9],
      ] as const)
        turn(a, () => line(0, -26, 0, -l, '#bac0c3', w));
      circ(0, 0, 8, '#969fa2');
    },
    draw({ h, m, s, time, pose, day, chrono }) {
      move(137, 82, 30, () => stamp(0, 8, String(day), day < 10 ? 11 : 21, 15.5, '500', '#a4a7aa'));
      for (const [x, y, a] of [
        [-105, 0, chrono * 0.2],
        [105, 0, pose ? 151.25 : time / 240],
        [0, 106, chrono * 6],
      ] as const)
        hand('counter', blackCounter, x, y, a, 12, 53, 12, 1, 2, 2.5, '#000b');
      hand('blackH', () => blackHand(149), 0, 0, h, 18, 152, 17, 1, 5, 5, '#060606bb');
      hand('blackM', () => blackHand(215), 0, 0, m, 18, 217, 17, 2, 5, 6, '#060606db');
      hand('blackS', blackSweep, 0, 0, s, 11, 224, 75, 1, 3, 3, '#000a');
    },
  };

  function gHand(hour: boolean) {
    const L = hour ? 180 : 244,
      w = hour ? 16.8 : 13.6;
    const p =
      'M-' +
      (w - 3) +
      ' -25V-42H-' +
      w +
      'V-' +
      (L - 19) +
      'L0 -' +
      L +
      'L' +
      w +
      ' -' +
      (L - 19) +
      'V-42H' +
      (w - 3) +
      'V-25H6V1H-6V-25Z';
    shape(p, lin(-w, 0, w, 0, '#29292a', '#3c3b3d', '#232325'), '#0c0c0d', 1.7);
    shape(box(-7, -77, 14, 46), '#060608');
    const a = w - 6.1;
    shape(`M-${a} -84V-${L - 22}L0 -${L - 9}L${a} -${L - 22}V-84Z`, '#eaeaec', '#111114', 0.8);
  }

  const par = [5, 4, 3, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4, 4, 3, 4, 4, 5];
  const distances = [485, 311, 154, 351, 403, 391, 521, 132, 322, 361, 186, 487, 312, 404, 149, 327, 381, 499];
  function arcLabel(text: string, angle: number, r: number, h: number, spacing: number, color: Paint, reverse = false) {
    const step = reverse ? -spacing : spacing;
    for (const [i, ch] of [...text].entries()) {
      turn(angle + (i - (text.length - 1) / 2) * step, () =>
        move(0, -r, reverse ? 180 : 0, () => stamp(0, h * 0.5, ch, h * 0.69, h, '500', color)),
      );
    }
  }
  function golfPlate(dim: boolean) {
    if (!dim) {
      ground(264, ['#38383a', '#131516', '#0e1011', '#08090b'], 0.44);
      clip(disk(0, 0, 264), () => {
        for (let j = -28; j <= 28; j++)
          for (let i = -21; i <= 21; i++) {
            const x = i * 13.4 + (j % 2) * 6.7,
              y = j * 10;
            circ(x, y + 1.25, 2.4, '#ffffff14');
            circ(x, y, 2.4, '#000c');
          }
      });
      circ(0, 0, 183, null, '#0007', 52);
      circ(0, 0, 184, null, lin(-54, -192, 100, 170, '#4e5053', '#303236', '#202327', '#16171a'), 39);
      circ(0, 0, 204, null, lin(-90, -188, 103, 170, '#86888a', '#27292b', '#0a0a0b'), 1.4);
      circ(0, 0, 164, null, lin(-90, -188, 103, 170, '#101113', '#313335', '#717275'), 1.5);
    }
    radial(12, (i) => {
      if (i !== 6)
        shape(box(-3.85, -163, 7.7, 23), dim ? '#99a1a0' : lin(-4, 0, 4, 0, '#444443', '#bebebe', '#444648'));
      if (i % 3 === 0) for (const x of [-3.8, 3.8]) line(x, -255, x, -238, dim ? '#4c5753' : '#959999', 2.45);
    });
    const lime = dim ? '#548c43' : '#5dd63e';
    for (const a of [-90, 0, 90, 180]) {
      arcLine(a + 13, a + 29, 254, 3, lime);
      arcLine(a + 9, a + 29, 248, 1.8, lime);
      arcLine(a + 31, a + 46, 253, 5.7, dim ? '#686d6e' : '#f6fbf9');
      arcLine(a + 49, a + 78, 254, 2.6, dim ? '#303a3a' : '#6e7478');
      arcLine(a + 49, a + 63, 248, 1.65, dim ? '#343d3a' : '#848889');
    }
    if (dim) return;
    for (const [a, s] of [
      [-60, 'BIRDIE'],
      [60, 'BOGEY'],
      [-122, 'EAGLE'],
      [122, 'DOUBLE'],
    ] as const) {
      arcLabel(s, a, 226, 14.4, 3.35, '#9b9e9f', Math.abs(a) > 90);
    }
    tag('PAR', -217, 42, 15, '#bbbcbc', 8, 500);
    tag('FAIRWAY', -102, 106, 14, '#bfc4c4', 22);
    tag('GOLF', -81, 59, 9.3, '#939799', 16, 500);
    move(81, -25, 0, () => {
      circ(0, 0, 10, '#c1c7c7');
      radial(8, () => line(0, -14, 0, -20, '#c1c7c7', 2.4));
      stamp(1, 56, '23°', 51, 26, '600', '#c1c5c6');
    });
    move(-83, -23, 0, () => {
      shape('M-9 12V-15L13 -8L-9 -1Z', lime, lime, 2);
      line(-16, 12, 4, 12, '#bec3bf', 2.3);
    });
    move(0, 148, 0, () => {
      well(0, 0, 80, lin(-12, -79, 8, 82, '#070909', '#2c2e30', '#090b0b'), '#101112', 6);
      circ(0, 0, 66, rad(-9, -42, 109, '#25272a', '#08090a'), '#424546', 1.45);
      radial(120, (i) => line(0, -76, 0, i % 5 === 0 ? -68 : -71, '#484b4d', 1.55));
      tag('HOLE', -16, 73, 14, '#bec2c3', 8);
    });
  }
  function holeStats(hole: number, dim: boolean) {
    const index = hole - 1;
    const parValue = par[index] as number;
    const score = (n: number) => String(n).padStart(2, '0');
    stamp(0, -170, score(parValue), 36, 26, '700', dim ? '#7fb76b' : '#d0d4d2');
    if (dim) return;
    stamp(-82, 30, String(distances[index]), 52, 24, '600', '#d4d7d9');
    stamp(-48, 30, 'm', 12, 11, '500', '#a7aaab');
    for (const [a, v] of [
      [-60, parValue - 1],
      [-120, parValue - 2],
      [60, parValue + 1],
      [120, parValue + 2],
    ] as const)
      turn(a, () => move(0, -183, Math.abs(a) > 90 ? 180 : 0, () => stamp(0, 11, score(v), 31, 24, '700', '#979da1')));
    move(0, 148, 0, () => {
      radial(120, (i) => {
        if (i / 120 < hole / 18) line(0, -76, 0, i % 5 === 0 ? -68 : -71, '#88e266', 1.9);
      });
      stamp(-22, 29, score(hole), 42, 32, '600', '#f7f8fa');
      stamp(22, 28, '/18', 41, 22, '500', '#b7bebe');
    });
  }
  functions.fairway = {
    plate: golfPlate,
    draw({ h, m, hole }) {
      holeStats(hole, false);
      hand('greenH', () => gHand(true), 0, 0, h, 20, 183, 6, 1, 5, 6, '#000b');
      hand('greenM', () => gHand(false), 0, 0, m, 17, 248, 6, 2, 6, 8, '#000b');
      cap(17.3, lin(-9, -14, 12, 13, '#525456', '#242728'), '#0f1011', '#353737');
    },
    dim({ h, m, hole }) {
      holeStats(hole, true);
      for (const [a, l, w] of [
        [h, 167, 18],
        [m, 230, 13],
      ] as const)
        turn(a, () => {
          line(0, -16, 0, -80, '#3b3e40', w);
          line(0, -80, 0, -l, '#dedede', w);
        });
      circ(0, 0, 13, '#4b4c4e');
    },
  };

  function yellowPlate(dim: boolean) {
    if (!dim) {
      ground(213, ['#111214', '#161618', '#151518'], 0.65);
      circ(0, 0, 195, rad(-8, -34, 235, '#202023', '#1c1c1e', '#191a1c', '#121213'), '#0d0e11', 1.6);
      circ(0, 0, 195, rad(0, 0, 195, '#0000', [0.84, '#0000'], [0.96, '#00000023'], '#0008'));
      texture(195, 0.52, 0.11);
    }
    tickRing(60, 210, 14, 9, 3.2, 1.12, dim ? '#838687' : '#efefed', dim ? '#343736' : '#dfdede');
    for (let i = 1; i <= 12; i++) {
      const a = (i * Math.PI) / 6,
        w = i >= 10 ? (i === 11 ? 23.5 : 29) : 15.9;
      stamp(Math.sin(a) * 173, -Math.cos(a) * 173 + 10.5, String(i), w, 22.1, '400', dim ? '#aaafaf' : '#e5e5e3');
    }
    if (dim) return;
    seal(-99, 102, '#ededeb', '#ffb127');
    tag('DASH', -76, 48, 7.8, '#b6b7b9', 10, 500);
    shape(rect(-15, 121, 30, 29, 3), lin(-12, 122, 12, 148, '#050505', '#080809', '#67696c'), '#161617', 1);
    shape(rect(-13.5, 122, 27, 26, 2), lin(0, 122, 0, 149, '#030304', '#17171a', '#151518'));
    shape('M-7 108L0 116L7 108Z', '#f4ac18');
  }
  function stickHand(l: number, w: number, dim = false) {
    if (dim) {
      shape(box(-w, -l, 2 * w, l - 21), '#dcdfde');
      return;
    }
    shape(
      box(-w, -l, 2 * w, l - 23.4),
      lin(-w, 0, w, 0, '#bdbdc0', '#f1f1f0', '#c2c2c2', '#f8f8f7', '#999a9a'),
      '#101013',
      0.67,
    );
    shape(box(-w + 2, -l + 2, 2 * w - 4, l - 27), lin(-w, 0, w, 0, '#afafae', '#f3f4f3', '#b8b8ba'));
    shape(box(-w, -25, 2 * w, 27), '#101013');
    circ(0, 0, 14.6, '#111113');
  }
  function yellowSweep() {
    const enamel = lin(-9, 0, 8, 1, '#c68107', '#f4a704', '#ffbd1f', '#e89106');
    shape('M-.85 -203L-1.6 -8H1.6L.85 -203Z', '#ffb217', '#ffc147', 0.4);
    shape(rect(-5, -2, 10, 39, 4), enamel);
    circ(0, 35.6, 6.6, null, '#ffb217', 4.15);
    cap(12.5, enamel, '#ffbc32', '#a0a1a0');
  }
  functions.dash = {
    plate: yellowPlate,
    draw({ h, m, s, day }) {
      stamp(0, 142, String(day), day < 10 ? 9.5 : 18, 14, '400', '#e5e6e5');
      hand('yellowH', () => stickHand(143, 5.8), 0, 0, h, 16, 146, 16, 1.6, 3.8, 5.3, '#000d');
      hand('yellowM', () => stickHand(194, 4.7), 0, 0, m, 16, 195, 16, 2, 4.5, 6, '#000d');
      hand('yellowS', yellowSweep, 0, 0, s, 16, 205, 47, 3, 5, 5, '#000b');
    },
    dim({ h, m }) {
      turn(h, () => stickHand(143, 5.4, true));
      turn(m, () => stickHand(193, 4.4, true));
      circ(0, 0, 9, '#eba21b');
    },
  };

  function nHand(length: number, thick: number) {
    const v = thick;
    shape(
      `M-${v} 0V-${length - 9}L0 -${length}L${v} -${length - 9}V0Z`,
      lin(-v, 0, v, 0, '#2c2b2f', '#08080b', '#131315', '#46454a'),
      '#29292a',
      0.46,
    );
    circ(
      0,
      0,
      thick > 2 ? 21.1 : 18.7,
      lin(-16, -16, 13, 16, '#111112', '#27272a', '#070709', '#18171b'),
      '#000',
      0.68,
    );
    if (thick < 2.1) {
      circ(0, 0, 13.4, '#101013', '#303033', 0.88);
      circ(0, 0, 7.8, lin(-5, -6, 5, 7, '#f8f8f8', '#dededf'), '#0b0a0b', 0.5);
    }
  }
  function nSmall() {
    shape('M-1.9 -90H1.9L2.3 34H-2.3Z', lin(-2, 0, 2, 0, '#4b4b50', '#09090b', '#17171a'));
    circ(0, 0, 10.6, '#0e0e10', '#222125', 0.6);
    circ(0, 0, 4.6, '#cfced1');
    circ(0, 0, 2.9, '#242327');
  }

  const paperFigures = {
    0: 'M-13 18V-18Q-13 -31 0 -31Q13 -31 13 -18V18Q13 31 0 31Q-13 31 -13 18Z',
    1: 'M-9 -21L2 -31V31',
    2: 'M-13 -14V-18Q-13 -31 0 -31Q13 -31 13 -18Q13 -9 6 1L-14 30H15',
    4: 'M7 32V-31H4L-15 12H16',
    8: 'M0 -3C-18 -3 -17 -31 0 -31C17 -31 18 -3 0 -3C19 -3 19 31 0 31C-19 31 -19 -3 0 -3',
  };
  function paperSlot(i: number, red = false) {
    turn(((i + 0.5) * 360) / 31, () => {
      const shell = rect(-14.1, -321.7, 28.2, 11.8, 5.75);
      shape(
        shell,
        red
          ? lin(0, -322, 2, -310, '#951414', '#d62f22', '#f14e2e')
          : lin(0, -322, 0, -309, '#797879', '#bab9b9', '#d9d9d8', '#e0e0df'),
        red ? '#d33523' : '#fcfcfa',
        0.85,
      );
    });
  }
  function finePlate(dim: boolean) {
    const ink = dim ? '#c5c8c8' : '#181819';
    if (!dim) {
      circ(0, 0, 334, lin(0, -333, 92, 332, '#eeeeec', '#fcfcfa', '#f4f4f1', '#f0f0ef'));
      circ(0, 0, 334, rad(0, 0, 333, '#0000', [0.78, '#00000000'], [0.93, '#00000007'], [0.985, '#0000001c'], '#0003'));
      texture(334, 0.6, 0.13);
      for (let j = 1; j <= 31; j++) {
        turn((j * 360) / 31, () => {
          const back = j >= 9 && j <= 23;
          move(0, -315.3, back ? 180 : 0, () => stamp(0, 8, String(j), j > 9 ? 19 : 10, 16.3, '400', '#2d2b2b'));
        });
        paperSlot(j, false);
      }
    }
    tickRing(60, 296, 19, dim ? 8 : 15, 3.8, 1.3, ink, dim ? '#555a58' : '#28282a');
    radial(12, (i) => {
      if (i % 2 !== 0 || i === 3 || i === 9) {
        line(0, -268, 0, -202, ink, 3.8);
        return;
      }
      if (i === 6) return;
      move(0, -233, 0, () => {
        if (i === 0 || i === 10) {
          move(-16, 0, 0, () => shape(paperFigures[1], null, ink, 4.2));
          move(10, 0, 0, () => shape(paperFigures[i === 0 ? 2 : 0], null, ink, 4.2));
        } else if (i === 2 || i === 4 || i === 8) shape(paperFigures[i], null, ink, 4.2);
      });
    });
    move(0, 140, 0, () => {
      if (!dim) {
        circ(0, 0, 101, lin(-18, -98, 11, 101, '#b3b1b1', '#ededeb', '#fff'));
        circ(0, 0, 98, rad(4, 17, 121, '#fafaf9', '#eeeeed', '#dcdcd9', '#d5d4d1'));
        circ(0, 0, 97, sweep(-41, '#ffffff00', '#ffffff85', '#75777905', '#ffffff08', '#ffffff96', '#ffffff00'));
        engine(98);
      } else circ(0, 0, 98, null, '#5b605e', 1.8);
      radial(60, (i) => {
        if (dim && i % 5) return;
        line(0, -95, 0, i % 5 === 0 ? -76 : -89, ink, i % 5 === 0 ? 1.9 : 0.82);
      });
    });
    if (dim) return;
    tag('PAPER', -132, 155, 17, '#171819', 29, 500);
    seal(-101, 109, '#414145', '#ed4126');
    shape(rect(-15, -79, 30, 3.2, 1.6), '#df412d');
  }
  functions.paper = {
    plate: finePlate,
    draw({ h, m, s, day }) {
      paperSlot(day - 1, true);
      paperSlot(day, true);
      hand('small', nSmall, 0, 140, s, 13, 94, 38, 0.85, 1.9, 2.9, '#17171a65');
      hand('fineH', () => nHand(191, 2.8), 0, 0, h, 24, 195, 23, 0.9, 2.5, 3.1, '#1111166e');
      hand('fineM', () => nHand(290, 2.02), 0, 0, m, 22, 294, 22, 1.5, 3.6, 3.1, '#1c1c227a');
    },
    dim({ h, m, day }) {
      for (const n of [day - 1, day]) turn(((n + 0.5) * 360) / 31, () => shape(rect(-12, -321, 24, 8, 4), '#d85440'));
      turn((day * 360) / 31, () =>
        move(0, -315, day >= 9 && day <= 23 ? 180 : 0, () =>
          stamp(0, 8, String(day), day > 9 ? 19 : 10, 16, '400', '#bec6c4'),
        ),
      );
      turn(h, () => line(0, 0, 0, -190, '#e4e6e5', 6.6));
      turn(m, () => line(0, 0, 0, -289, '#e4e6e5', 4.4));
      circ(0, 0, 15, '#a4aaa9');
      circ(0, 0, 7, '#000');
    },
  };

  function depthIndex(i: number, dim: boolean) {
    const long = i % 3 !== 0,
      end = long ? 192 : 253,
      top = 288;
    const facet = (w: number, tip: number, t: number, b: number) =>
      new Path2D(
        'M-' +
          (w - 3) +
          ' -' +
          t +
          'H' +
          (w - 3) +
          'L' +
          w +
          ' -' +
          (t - 3) +
          'L' +
          tip +
          ' -' +
          (b + 3) +
          'L' +
          (tip - 3) +
          ' -' +
          b +
          'H-' +
          (tip - 3) +
          'L-' +
          tip +
          ' -' +
          (b + 3) +
          'L-' +
          w +
          ' -' +
          (t - 3) +
          'Z',
      );
    const p = facet(21, 17, top, end),
      glass = facet(12, 9.5, top - 8, end + 8);
    if (dim) {
      shape(glass, '#b4d8d1');
      return;
    }
    const a = (i * Math.PI) / 6;
    cast(3, 5, 5, '#030307e0', () => shape(p, '#14151a', '#0d0e10', 1.8));
    const m = 21 * Math.cos(a + 0.6),
      n = -21 * Math.sin(a + 0.6);
    shape(p, lin(-m, -244 - n, m, -244 + n, '#292a2e', '#b9bec2', '#f9f9fa', '#737477', '#25272c', '#cac9ca'));
    shape(
      facet(18.5, 14.4, top - 2.8, end + 3.1),
      lin(-10, -top, 9, -end, '#e1e2e2', '#fdfdfd', '#9c9b9e', '#f7f7f8'),
      '#18191d',
      0.5,
    );
    shape(glass, lin(0, -top, 0, -end, '#c7c9c7', '#f7f9f9', '#fff', '#f3f5f6'), '#78797a', 1.5);
  }
  function depthNumerals(dim: boolean) {
    const glyphs = {
      1: 'M-9 -14L-1 -22H3V22',
      2: 'M-20 -11V-14Q-20 -22 -12 -22H11Q20 -22 20 -13V-10Q20 -3 13 -1L-14 6Q-20 8 -20 14V22H20',
      3: 'M-20 -12V-14Q-20 -22 -12 -22H10Q20 -22 20 -12V-9Q20 -1 11 -1H-6H11Q20 -1 20 9V13Q20 22 10 22H-12Q-20 22 -20 14V12',
      6: 'M18 -12V-14Q18 -22 9 -22H-10Q-20 -22 -20 -10V12Q-20 22 -10 22H10Q20 22 20 13V9Q20 0 10 0H-20',
    };
    for (const [v, x, y] of [
      [1, -27, -211],
      [2, 11, -211],
      [3, 214, 0],
      [6, 0, 213],
      [9, -214, 0],
    ] as const)
      move(x, y, 0, () => {
        const path = glyphs[v === 9 ? 6 : v];
        if (v === 9) c.rotate(Math.PI);
        c.lineJoin = 'round';
        c.lineCap = 'butt';
        if (dim) {
          shape(path, null, '#e6794c', 5.4);
          return;
        }
        cast(2.4, 4.2, 5, '#000d', () => shape(path, null, '#331a14', 11.4));
        const g = lin(
          0,
          -25,
          0,
          26,
          ...(v === 9 ? ['#a63819', '#f26730', '#ff8a4c'] : ['#ff9453', '#f0642c', '#c74821']),
        );
        shape(path, null, g, 10.4);
        shape(path, null, '#ef622d', 7.9);
      });
  }
  function depthPlate(dim: boolean) {
    if (!dim) {
      ground(302, ['#212328', '#303135', '#29292c', '#272727'], 0.63);
      texture(298, 1.15, 0.048);
    }
    radial(12, (i) => {
      if (!dim) arcLine(5.96, 24.04, 289, 1.4, lin(-40, -288, 90, -266, '#9b9b9b', '#ececea', '#c6c6c6'));
      for (let j = 1; j <= 4; j++)
        turn(j * 6, () => line(0, -289, 0, dim ? -278 : -264, dim ? '#596763' : '#d5d6d6', dim ? 2.1 : 1.55));
      depthIndex(i, dim);
    });
    depthNumerals(dim);
    if (dim) return;
    cast(1.3, 2.4, 2.2, '#000e', () =>
      seal(-133, 65, lin(-15, -155, 9, -111, '#fff', '#9fa0a4', '#f8fafb', '#a1a1a1'), '#ff753f', true),
    );
    tag('DEPTH', -88, 125, 17, '#f3f4f4', 17);
    for (let i = 0; i < 3; i++)
      move(0, 94 + i * 8, 0, () =>
        shape('M-29 1Q-22 -6 -15 0T0 0T15 0T29 0', null, i === 0 ? '#fa7435' : '#dcdedf', 2.45),
      );
    tag('AUTOMATIC', 139, 113, 11.3, '#eeeef0', 9);
  }
  function broadArrow(minute: boolean, dim = false) {
    const top = minute ? 278 : 191,
      base = top - (minute ? 54 : 51),
      w = minute ? 11 : 14;
    const head = `M0 -${top - 11}L-25 -${base + 7}H25Z`;
    const shaft = rect(-6.3, -base + 6, 12.6, base - 36, 4);
    if (dim) {
      shape(head, minute ? '#f4af6a' : '#c6e7dc');
      shape(shaft, minute ? '#f4af6a' : '#c6e7dc');
      return;
    }
    const arrow =
      'M0 -' +
      top +
      'L-38 -' +
      (base + 3) +
      'Q-40 -' +
      base +
      ' -36 -' +
      base +
      'H-' +
      w +
      'L-15 36L-8 43H8L15 36L' +
      w +
      ' -' +
      base +
      'H36Q40 -' +
      base +
      ' 38 -' +
      (base + 3) +
      'Z';
    shape(arrow, lin(-18, -top, 1, 25, '#eff0f0', '#fdfdfd', '#ececec', '#fcfcfc', '#c3c4c6'), '#222327', 1.1);
    clip(arrow, () => {
      shape(
        `M0 -${top}L40 -${base}H21V60H0Z`,
        lin(0, -top, 0, 45, '#77787d', '#d5d5d7', '#9e9ea1', '#737478', '#dadbdd'),
      );
      shape(`M0 -${base + 15}L-38 -${base}H38Z`, '#ededed66');
      line(0, -top, 0, 38, '#f5f5f6', 1);
    });
    for (const p of [head, shaft]) shape(p, '#fafdfd', '#98999e', 1.45);
    circ(0, 0, 17.4, lin(-14, -7, 14, 9, '#f8f8f8', '#dededf', '#88888b'));
  }
  function depthSecond() {
    shape('M-1 -290H1L2 2H-2Z', '#ececee', '#838388', 0.7);
    shape('M0 -230L-13 -184L0 -168L13 -184Z', '#ff7839', '#562417', 1);
    shape('M0 -218L-9 -184L0 -173L9 -184Z', '#fff2dd');
    shape('M0 -46L-4 -9L-4 38L0 55L4 38L4 -9Z', lin(-5, 0, 5, 0, '#fff', '#f1f1f2', '#a8a8ac', '#77787a'));
    metalCap(6.6);
  }
  functions.depth = {
    plate: depthPlate,
    draw({ h, m, s }) {
      hand('depth-h', () => broadArrow(false), 0, 0, h, 42, 197, 47, 3, 7, 9, '#000c');
      hand('depth-m', () => broadArrow(true), 0, 0, m, 42, 282, 47, 5, 9, 10, '#000b');
      hand('depth-s', depthSecond, 0, 0, s, 18, 292, 57, 4, 10, 9, '#0006');
    },
    dim({ h, m }) {
      turn(h, () => broadArrow(false, true));
      turn(m, () => broadArrow(true, true));
      circ(0, 0, 7, '#c4d2cc');
    },
  };

  const art = functions[model.id];
  const r = model.radius;
  const px = Math.min(1200, Math.max(640, target.width * 2));
  const plate = canvas(px, px);
  c = plate.getContext('2d') as CanvasRenderingContext2D;
  scale = px / (2 * r);
  c.translate(px / 2, px / 2);
  c.scale(scale, scale);
  c.fillStyle = '#000';
  c.fillRect(-r, -r, r * 2, r * 2);
  art.plate(dim);

  c = target.getContext('2d') as CanvasRenderingContext2D;
  return (time: number, day: number, chrono: number, hole: number, pose = false) => {
    c.resetTransform();
    c.imageSmoothingQuality = 'high';
    c.drawImage(plate, 0, 0, target.width, target.height);
    scale = target.width / (2 * r);
    c.setTransform(scale, 0, 0, scale, target.width / 2, target.height / 2);
    const seconds = dim ? Math.floor(time / 60) * 60 : Math.floor(time * model.ticks) / model.ticks;
    const h = pose ? model.pose[0] : (seconds / 120) % 360;
    const m = pose ? model.pose[1] : (seconds / 10) % 360;
    const s = pose ? (model.id === 'rally' ? 0 : model.pose[2]) : (seconds * 6) % 360;
    const reading = { h, m, s, day, time, pose, chrono, hole };
    if (dim) art.dim(reading);
    else art.draw(reading);
  };
}
