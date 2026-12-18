// The stag moves in joint space. All distances are in the watch's 480-unit plane.
const { sin, cos, PI, exp, sqrt, min, max } = Math;
const unit = (x) => max(0, min(1, x));
const ease = (x) => {
  x = unit(x);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const pulse = (x, center, width) => exp(-(((x - center) / width) ** 2));
function mixStag(a, b, x) {
  const pose = {};
  for (const key of Object.keys(b)) pose[key] = a[key] + (b[key] - a[key]) * x;
  return pose;
}
function stagPose(t) {
  const loop = t % 26.8;
  const interval = (s, inTime, hold, outTime) =>
    ease((loop - s) / inTime) * (1 - ease((loop - s - inTime - hold) / outTime));
  const alert = interval(1.86, 0.52, 1.94, 0.97) + interval(15.27, 0.53, 1.38, 0.96);
  const graze = interval(5.43, 1.6, 3.8, 1.51);
  const paw = interval(12.54, 0.56, 1.61, 0.54);
  const call = interval(18.68, 1.04, 3.07, 1.71);
  const B = sin(t * 2.15 + 0.28 * sin(0.86 * t)),
    S = sin(1.21 * t),
    F = sin(3.12 * t);
  const grazing = t * 4.85 + 0.36 * sin(t * 2);
  const beat = loop - 12.65;
  const cycle = (((beat + 0.25) % 2.88) + 2.88) % 2.88;
  const stamp = (offset) => {
    const x = cycle - offset;
    return ease(x / 0.34) * (1 - ease((x - 0.4) / 0.22));
  };
  const reach = (offset) => {
    const x = cycle - offset;
    return ease((x - 0.13) / 0.3) * (1 - ease((x - 0.52) / 0.36));
  };
  const knee = paw * (stamp(0.02) + 0.82 * stamp(0.92));
  const stretch = paw * (reach(0.02) + 0.94 * reach(0.92));
  const shuffle = loop < 13.4 ? loop - 2 : loop - 15.4;
  const earTurn =
    alert * (pulse(shuffle, 0.54, 0.19) + 0.68 * pulse(shuffle, 1.41, 0.2) + 0.4 * pulse(shuffle, 1.9, 0.27));
  const twitch = pulse(t % 4.87, 1.6, 0.095) + 0.6 * pulse(t % 4.87, 1.84, 0.069);
  const rest = 1 - call - graze - alert - paw;
  const neck = 0.45 + 0.075 * S + 0.018 * B;
  const lower = 0.25 + 0.096 * sin(1.9 * t + 0.45);
  const roar = loop - 19.5;
  const force = call * (0.93 + 0.055 * sin(t * 17) + 0.015 * sin(t * 32));
  return {
    // Neck from vertical; skull pitch is absolute to avoid double rotation.
    neck:
      neck * rest +
      alert * (0.2 + 0.075 * sin(2 * t)) +
      graze * (2.37 + 0.066 * sin(grazing)) +
      paw * (0.84 + 0.24 * knee) +
      call * (0.51 + 0.055 * S),
    pitch:
      lower * rest +
      alert * (-0.24 + 0.16 * cos(t * 2.28)) +
      graze * (1.22 + 0.108 * sin(grazing - 0.85)) +
      paw * (0.54 + 0.12 * F) +
      call * (-0.88 + 0.053 * B + 0.023 * sin(t * 14)),
    yaw: 0.07 * cos(0.81 * t) + alert * (0.33 + 0.14 * F) + 0.07 * graze * S,
    bodyX: 1.55 * sin(t * 1.14) + graze * 3.1 - paw * (2 + 3 * knee) + call * 1.6,
    bodyY: B * 0.66 + graze * 3.6 + 1.6 * paw * stretch - 1.6 * call,
    rib: 1.18 * B + 2 * force,
    knee,
    stretch,
    // Separate delayed rotations keep the pinnae independent of the antlers.
    earA: 0.14 * S + 0.5 * twitch + 0.69 * alert - 0.98 * earTurn + 0.24 * graze - 0.58 * call,
    earB: -0.12 * F - 0.39 * twitch + 0.55 * earTurn - 0.42 * graze - 0.64 * call,
    jaw: 0.035 + 0.13 * graze * (1 + sin(grazing * 1.71)) + force * (0.87 + 0.13 * S),
    blink: pulse(t % 5.3, 1.12, 0.072) + pulse(t % 8.78, 4.35, 0.067) + call * 0.7,
    tail: 0.12 * sin(2 * t) + 0.92 * pulse(t % 5.47, 2, 0.146) + paw * 0.38 + graze * 0.26,
    graze,
    call,
    alert,
    roar,
    mist: force * ease(roar / 0.39) * (1 - ease((roar - 3.17) / 0.96)),
  };
}
const paths = new Map();
function drawStag(c, p, s) {
  const ink = p.fir[4],
    shade = p.fir[2],
    rim = p.haze,
    glow = `${rim}ae`;
  function paint(d, color = ink, cache = false) {
    if (cache && !paths.has(d)) paths.set(d, new Path2D(d));
    c.fillStyle = color;
    c.fill(cache ? paths.get(d) : new Path2D(d));
  }
  const turn = (x, y, r, fn) => {
    c.save();
    c.translate(x, y);
    c.rotate(r);
    fn();
    c.restore();
  };
  function blob(x, y, a, b, color) {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, 2 * PI);
    c.fillStyle = color;
    c.fill();
  }
  // A tapered leg section between two joints.
  function bone(x, y, X, Y, r, R, color) {
    const dx = X - x,
      dy = Y - y,
      u = 1 / Math.hypot(dx, dy),
      nx = dy * u,
      ny = -dx * u;
    c.beginPath();
    c.moveTo(x + nx * r, y + ny * r);
    c.lineTo(X + nx * R, Y + ny * R);
    c.lineTo(X - nx * R, Y - ny * R);
    c.lineTo(x - nx * r, y - ny * r);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    blob(x, y, r, r, color);
    blob(X, Y, R, R, color);
  }
  // The hooves stay on the rock except for the lifted near foreleg.
  const bx = s.bodyX,
    by = s.bodyY,
    dy = s.rib;
  const x = 158 + bx,
    y = 303 + by;
  c.save();
  // Hind limbs. The fetlocks and heels take up the small changes in weight.
  for (const far of [true, false]) {
    const color = far ? shade : ink;
    const hip = 108 + bx * 0.55 + (far ? 6 : 0);
    const hock = (far ? 103 : 89) + bx * 0.45,
      hoof = far ? 109 : 92;
    const stifle = (far ? 120 : 109) + bx * 0.72;
    bone(hip, 309 + by * 0.56, stifle, 325 + by * 0.4, 13, 7.3, color);
    bone(stifle, 325 + by * 0.4, hock, far ? 346 : 344, 7.3, 3.5, color);
    bone(hock, far ? 346 : 344, hoof - 2, 361, 3.35, 2.1, color);
    bone(hoof - 2, 361, hoof, 368, 2.2, 2.48, color);
    turn(hoof, 367, 0, () => paint('M-2 0L2 -1Q4 2 7 6H-3Z', color, true));
  }
  function fore(far) {
    const color = far ? shade : ink;
    const up = far ? 0 : s.knee,
      reach = far ? 0 : s.stretch;
    const shoulder = x + (far ? 10 : -3),
      Y = y + 8;
    const foot = (far ? 168 : 151) + reach * 26 - up * 11;
    const height = (far ? 366 : 368) - up * 22;
    const heelX = foot - 2.2 - 6 * up,
      heelY = height - 6 + 3 * up;
    // A forward-folding carpus between the upper arm and cannon.
    const ax = heelX - shoulder,
      ay = heelY - Y,
      L = Math.hypot(ax, ay);
    const fold = sqrt(max(0, 25.9 ** 2 - 0.25 * L * L));
    const offset = 2.1 + 0.2 * s.bodyX + 2 * s.graze + min(1, up * 1.6) * fold;
    const bendX = (shoulder + heelX) * 0.5 + (ay / L) * offset;
    const bendY = (Y + heelY) * 0.5 - (ax / L) * offset;
    bone(shoulder, Y, bendX, bendY, 7.7, 3.45, color);
    bone(bendX, bendY, heelX, heelY, 3.25, 2, color);
    bone(heelX, heelY, foot, height, 2.15, 2.4, color);
    turn(foot, height, up * 1.1 - 0.12 * reach, () => paint('M-2 -1L2 -1 7 5H-3Z', color, true));
  }
  fore(true);
  turn(102 + 0.55 * bx, 298 + 0.6 * by, s.tail, () =>
    paint('M5 -4Q-4 -9 -12 0Q-16 5 -19 12Q-10 11 -3 7L5 1Z', ink, true),
  );
  const hip = 108 + 0.55 * bx;
  // Spine, flanks and the rib cage. The upper foreleg sits under the shoulder.
  c.beginPath();
  c.moveTo(hip - 15, 307 + by * 0.6);
  c.bezierCurveTo(hip - 13, 283 + by * 0.6, hip + 9, 297 + by * 0.5, x - 21, 290 + by - dy * 0.5);
  c.bezierCurveTo(x - 9, 287 + by - dy, x + 4, 280 + by, x + 16, y - 10);
  c.bezierCurveTo(x + 29, y + 2, x + 18, y + 20, x + 4, y + 22);
  c.bezierCurveTo(x - 19, y + 26 + dy, hip + 22, 319 + by + dy, hip + 6, 321 + by * 0.6);
  c.quadraticCurveTo(hip - 16, 324 + by * 0.6, hip - 15, 307 + by * 0.6);
  c.fillStyle = ink;
  c.fill();
  fore(false);
  // Shoulder to atlas. A curve follows the neck through the entire grazing arc.
  const sn = sin(s.neck),
    cs = cos(s.neck),
    len = 48.2 + 3.1 * s.graze + 1.9 * s.call;
  const hx = x + sn * len,
    hy = y - cs * len;
  const mx = x + sn * len * 0.55,
    my = y - cs * len * 0.55 - 3;
  c.beginPath();
  c.moveTo(x - 19, y - 12);
  c.bezierCurveTo(x - 4, y - 15, mx - 12 * cs, my - 12 * sn, hx - 7 * cs, hy - 8 * sn);
  c.lineTo(hx + 8 * cs, hy + 9 * sn);
  c.quadraticCurveTo(mx + 12 * cs, my + 12 * sn, x + 18 * cs, y + 18 * sn + 4);
  c.quadraticCurveTo(x + 8, y + 18, x - 16, y + 11);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
  // Inner mane and a rim of cold moonlight.
  turn(x, y, s.neck, () => {
    paint('M10 -33Q12 -18 19 -8L16 -9 19 -2 14 -6 15 1 11 8 9 -5Z', ink, true);
    paint('M10 -32Q11 -20 16 -12L12 -15 12 -9 8 -3 9 -11 6 -9Z', shade, true);
    paint('M-9 -38L-8 -43 -6 -44 -10 -30 -13 -24Z', glow, true);
  });
  turn(hip, 295 + by * 0.5, 0, () => {
    paint('M-13 10Q-9 -5 7 -3L13 -1 2 -1Q-8 -1 -13 10Z', glow, true);
    paint('M-13 13Q-9 3 4 2L-3 5 -2 7 -7 8Z', shade, true);
  });
  turn(hx, hy, s.pitch, () => {
    // Antlers stay rigidly anchored to the cranium. Yaw separates the beams.
    turn(2, -7, -s.yaw * 0.45, () => {
      paint(
        'M-5 4C-8 -10 -37 -4 -49 -31Q-45 -15 -33 -13Q-41 -22 -38 -34Q-38 -21 -23 -13Q-32 -26 -28 -41Q-28 -25 -11 -12Q-17 -21 -15 -27Q-13 -18 -7 -14L1 3Z',
        ink,
        true,
      );
    });
    turn(4, -7, s.yaw * 0.55, () => {
      paint(
        'M-3 3Q4 -7 2 -16Q-8 -27 -6 -36Q-3 -25 3 -23Q-2 -34 4 -46Q1 -32 9 -26Q17 -33 18 -42Q19 -30 8 -21L7 -16Q21 -20 27 -32Q24 -18 5 -10L2 4Z',
        ink,
        true,
      );
    });
    turn(6, -6, s.earB, () => paint('M-3 1Q1 -12 15 -14Q11 -3 1 2Z', ink, true));
    blob(1, 1, 10.6, 11.4, ink);
    c.save();
    c.scale(1 - 0.22 * Math.abs(s.yaw), 1);
    // A separate jaw opens about the hinge at the base of the cheek.
    turn(7, 6, 0.47 * s.jaw, () => {
      paint('M-6 -4L4 -4 20 1Q18 6 8 5L-3 6Z', ink, true);
      paint('M6 4L20 1 18 4 10 5Z', shade, true);
    });
    paint('M-8 5L-9 -4Q0 -17 13 -7L18 -4 28 -2 31 1 29 6 20 6 13 5 8 9 -2 10Z', ink, true);
    paint('M-7 -5Q2 -15 13 -7L20 -3 14 -4Q5 -10 -7 -5Z', glow, true);
    paint('M6 1L11 -1 15 0 11 4 8 4Z', shade, true);
    blob(11.5, 0.36, 1.55, max(0.14, 1.13 * (1 - s.blink)), rim);
    turn(1, -3, s.earA, () => {
      paint('M0 1Q-17 4 -22 -12Q-8 -13 2 -2Z', ink, true);
      paint('M-18 -9Q-10 -8 -5 -3Q-13 -3 -18 -9Z', shade, true);
    });
    c.restore();
  });
  if (s.mist > 0.02) {
    const nx = hx + 28 * cos(s.pitch) - 6 * sin(s.pitch),
      ny = hy + 28 * sin(s.pitch) + 6 * cos(s.pitch);
    c.save();
    c.globalCompositeOperation = 'screen';
    for (let j = 0; j < 9; j++) {
      const u = (s.roar * 0.96 + j / 9) % 1;
      const alpha = s.mist * 0.25 * sin(PI * u);
      const cx = nx + u * (56 + 13 * sin(3 * j)) + 0.96,
        cy = ny - 47 * u + 11 * sin(u * 5 + j * 3) * u;
      const r = 2.1 + u * 14;
      const fog = c.createRadialGradient(cx, cy, 0, cx, cy, r);
      fog.addColorStop(0, '#e5ffff');
      fog.addColorStop(1, '#e5ffff00');
      c.globalAlpha = alpha;
      blob(cx, cy, r, r, fog);
    }
    c.restore();
  }
  c.restore();
}

// Grań. A stag on a rocky ledge, above a tarn in the light of the aurora.

const tones = [
  {
    sky: ['#100c2b', '#391953', '#543972', '#cc679b', '#ffc8d2'],
    light: '#fff6f1',
    veil: ['#8c47e6', '#fb3796', '#ff98d6', '#ffe9fb'],
    moon: '#ffdcdf',
    snow: '#ffe6f4',
    haze: '#f7a9cd',
    shadow: '#614988',
    ice: '#bb74b1',
    lake: ['#f6abc7', '#9260a5', '#381a61', '#0c1134'],
    fir: ['#534079', '#302660', '#19163e', '#0f0d2b', '#07091b'],
  },
  {
    sky: ['#041131', '#07223e', '#074c60', '#1e909e', '#99fbe4'],
    light: '#f1fffa',
    veil: ['#1283e0', '#06e2ef', '#56ffc5', '#eaffdf'],
    moon: '#dffff4',
    snow: '#ddfff9',
    haze: '#a2f6e8',
    shadow: '#1b526c',
    ice: '#4d9fab',
    lake: ['#96eddb', '#287f96', '#103953', '#061a36'],
    fir: ['#124862', '#0b3247', '#06253a', '#021729', '#010d1a'],
  },
  {
    sky: ['#020421', '#081239', '#142662', '#3a5bb3', '#78cfe7'],
    light: '#f9ffff',
    veil: ['#254bea', '#058ed4', '#10fbb7', '#94ffcc'],
    moon: '#d9fffd',
    snow: '#dffbff',
    haze: '#8ef3ff',
    shadow: '#263985',
    ice: '#4675d8',
    lake: ['#8cdffd', '#2972c6', '#163377', '#0a1648'],
    fir: ['#17347b', '#102761', '#071946', '#060e2c', '#010718'],
  },
];
const tau = Math.PI * 2;
function sheet(top, height, res = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = 480 * res;
  canvas.height = height * res;
  const c = canvas.getContext('2d');
  c.scale(res, res);
  c.translate(0, -top);
  return c;
}
function gradient(c, y, end, colors) {
  const g = c.createLinearGradient(0, y, 0, end);
  colors.forEach((v, i) => {
    g.addColorStop(i / (colors.length - 1), v);
  });
  return g;
}
function circle(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = color;
  c.fill();
}
function daub(c, path, ink) {
  c.fillStyle = ink;
  c.fill(new Path2D(path));
}
function wash(c, x, y, rx, ry, colors) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  colors.forEach((v, i) => {
    g.addColorStop(i / (colors.length - 1), v);
  });
  circle(c, 0, 0, 1, g);
  c.restore();
}

function paintLandscape(p) {
  let seed = 607;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const stars = [],
    sky = sheet(0, 480),
    cliffs = sheet(160, 320);
  sky.fillStyle = gradient(sky, 0, 302, p.sky);
  sky.fillRect(0, 0, 480, 318);
  for (let i = 0; i < 320; i++) {
    const x = rnd() * 480,
      y = rnd() * 252;
    if (i % 13 === 0) stars.push([x, y, 0.6 + rnd(), rnd() * tau]);
    sky.globalAlpha = (0.36 + rnd() * 0.64) * (1 - y / 300);
    circle(sky, x, y, 0.3 + rnd() * 0.86, p.light);
  }
  sky.globalAlpha = 1;
  sky.fillStyle = gradient(sky, 309, 454, p.lake);
  sky.fillRect(0, 309, 480, 172);
  for (let j = 0; j < 288; j++) {
    const v = rnd(),
      x = 80 + rnd() * 319,
      y = 309 + 137 * v;
    sky.fillStyle = rnd() > 0.48 ? `${p.light}4e` : `${p.fir[2]}78`;
    sky.fillRect(x, y, 1 + rnd() * (4 + 16 * v), 0.55 + v * 0.85);
  }
  const c = cliffs;
  wash(c, 168, 265, 151, 111, [`${p.moon}ee`, `${p.haze}87`, `${p.haze}00`]);
  const moon = gradient(c, 206, 318, ['#ffffff', p.moon, p.haze]);
  circle(c, 168, 265, 57, moon);
  c.save();
  c.clip();
  daub(
    c,
    'M116 250L133 240 137 231 147 235 162 227 167 219 179 227 168 234 161 233 156 242 149 238 140 249Z M194 226L211 234 218 250 200 246 196 240 187 241Z M189 262L204 248 219 255 211 266 195 269Z',
    `${p.ice}20`,
  );
  c.restore();
  function shape(points, color, rough = 0) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    function edge(a, b, x, y) {
      const len = Math.hypot(x - a, y - b);
      if (rough && len > 5) {
        const u = (a + x) / 2 + (rnd() - 0.5) * rough * Math.sqrt(len);
        const v = (b + y) / 2 + (rnd() - 0.5) * rough * Math.sqrt(len);
        edge(a, b, u, v);
        edge(u, v, x, y);
      } else c.lineTo(x, y);
    }
    for (let i = 2; i < points.length; i += 2) edge(points[i - 2], points[i - 1], points[i], points[i + 1]);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  const ridge = (points, color, base) => shape([...points, 480, base, 0, base], color, 0.75);
  ridge(
    [0, 256, 22, 241, 61, 228, 104, 271, 138, 284, 202, 288, 236, 266, 267, 255, 289, 261, 383, 242, 480, 232],
    `${p.ice}99`,
    310,
  );
  ridge(
    [0, 204, 36, 227, 54, 211, 81, 238, 93, 238, 129, 285, 187, 300, 241, 315, 480, 315],
    gradient(c, 216, 307, [p.fir[0], p.shadow, p.ice]),
    311,
  );
  shape(
    [
      0, 209, 36, 227, 54, 211, 59, 223, 81, 238, 93, 239, 111, 265, 91, 254, 96, 267, 66, 241, 71, 251, 52, 224, 40,
      246, 27, 232,
    ],
    p.ice,
    0.5,
  );
  shape([30, 226, 54, 211, 80, 237, 59, 225, 61, 232, 54, 218, 49, 226, 44, 225, 38, 235], p.snow, 0.5);
  ridge(
    [
      0, 312, 202, 310, 229, 290, 244, 268, 262, 259, 283, 228, 291, 231, 324, 192, 338, 207, 348, 208, 379, 250, 416,
      220, 433, 233, 449, 226, 480, 204,
    ],
    gradient(c, 194, 310, [p.fir[1], p.shadow, p.ice]),
    312,
  );
  shape(
    [
      324, 192, 321, 211, 314, 218, 296, 256, 289, 261, 287, 278, 280, 272, 259, 295, 263, 280, 241, 289, 265, 259, 282,
      230, 290, 232,
    ],
    p.ice,
    0.65,
  );
  shape(
    [
      247, 266, 264, 258, 283, 228, 291, 231, 324, 192, 337, 206, 347, 209, 379, 249, 354, 232, 347, 223, 338, 222, 347,
      240, 328, 218, 324, 202, 316, 222, 310, 222, 302, 236, 301, 228, 285, 254, 282, 243, 263, 266,
    ],
    p.snow,
    0.48,
  );
  shape([325, 208, 336, 232, 358, 254, 342, 246, 350, 267, 328, 239, 316, 262, 301, 276, 320, 227], p.ice, 0.4);
  shape([301, 242, 282, 270, 303, 253, 312, 228], p.shadow, 0.62);
  shape([313, 221, 309, 234, 296, 246, 297, 237], p.snow, 0.45);
  shape([371, 257, 413, 219, 432, 231, 450, 225, 480, 201, 480, 234, 433, 250, 407, 245, 420, 236], p.ice, 0.45);
  shape([385, 246, 415, 221, 434, 233, 419, 231, 421, 240, 412, 230], p.snow, 0.32);
  wash(c, 174, 300, 192, 61, [`${p.haze}e8`, `${p.haze}89`, `${p.haze}00`]);
  // Broken mountain reflections, dropping into a deep central pool.
  shape(
    [200, 312, 261, 310, 342, 309, 408, 312, 342, 363, 321, 370, 321, 382, 294, 360, 281, 361, 240, 327],
    `${p.fir[1]}55`,
    0.97,
  );
  shape([264, 327, 320, 333, 332, 383, 307, 356, 297, 351], `${p.shadow}4d`, 1);
  function pine(x, y, h, tint) {
    const lean = (rnd() - 0.5) * 0.11;
    const tiers = Math.max(4, Math.min(15, Math.round(h / 3)));
    c.save();
    c.translate(x, y);
    c.transform(h, 0, lean * h, h, 0, 0);
    c.fillStyle = tint;
    c.fillRect(-0.013, -0.88, 0.026, 0.9);
    c.beginPath();
    c.moveTo(0, -1);
    for (const s of [-1, 1]) {
      c.moveTo(0, -1);
      for (let i = 0; i < tiers; i++) {
        const a = i / tiers,
          v = -0.95 + a * 0.86,
          w = s * (0.033 + a * 0.15) * (0.68 + rnd() * 0.55);
        c.lineTo(w * 0.68, v + 0.05);
        c.lineTo(w, v + 0.055 + rnd() * 0.055);
        c.lineTo(w * 0.66, v + 0.084);
        c.lineTo(w * 0.71, v + 0.106);
        c.lineTo(w * 0.28, v + 0.063);
      }
      c.lineTo(0, -0.08);
      c.closePath();
    }
    c.fill();
    c.restore();
  }
  function bank(points, tint, height) {
    for (let i = 2; i < points.length; i += 2) {
      const x = points[i - 2],
        y = points[i - 1],
        dx = points[i] - x,
        dy = points[i + 1] - y;
      if (points[0] === 0 ? dx < 0 : dx > 0) break;
      const count = Math.floor(Math.abs(dx) / Math.max(1.3, height * 0.08));
      for (let j = 0; j < count; j++) {
        const u = j / count;
        const depth = 0.36 + 0.64 * Math.abs((x + u * dx) / 240 - 1);
        pine(x + u * dx, y + u * dy + 3, (0.35 + rnd() * 0.76) * height * depth, tint);
      }
    }
    shape([...points, points.at(-2), 480, points[0], 480], tint);
  }
  bank([480, 236, 422, 238, 371, 275, 348, 280, 294, 299, 244, 311, 480, 313], p.fir[0], 14);
  bank([480, 247, 423, 273, 377, 296, 334, 309, 293, 323, 393, 324, 480, 322], p.fir[1], 26);
  bank([480, 261, 405, 286, 377, 310, 341, 334, 310, 344, 480, 350], p.fir[2], 38);
  bank([480, 289, 409, 309, 378, 350, 342, 360, 301, 378, 480, 383], p.fir[3], 52);
  bank([0, 254, 45, 272, 73, 297, 100, 310, 122, 321, 0, 323], p.fir[0], 18);
  bank([0, 268, 63, 306, 96, 330, 127, 344, 0, 345], p.fir[1], 33);
  bank([0, 287, 38, 311, 102, 355, 128, 379, 0, 386], p.fir[2], 45);
  for (const [x, y, h] of [
    [43, 363, 126],
    [64, 361, 85],
    [16, 346, 153],
    [461, 357, 146],
    [418, 375, 159],
    [381, 384, 100],
    [361, 399, 79],
    [343, 417, 54],
    [295, 444, 47],
  ])
    pine(x, y, h, p.fir[4]);
  shape(
    [
      0, 313, 42, 348, 79, 368, 115, 375, 171, 369, 207, 373, 227, 383, 193, 393, 188, 408, 171, 411, 194, 430, 238,
      438, 289, 421, 334, 407, 358, 403, 375, 381, 420, 361, 480, 305, 480, 480, 0, 480,
    ],
    p.fir[4],
    0.52,
  );
  // Cold light only reaches the lip of the ledge.
  shape(
    [80, 370, 102, 365, 129, 373, 172, 368, 202, 372, 222, 381, 181, 377, 144, 377, 129, 380, 106, 374, 88, 375],
    p.fir[1],
    0.38,
  );
  shape([139, 379, 184, 376, 214, 380, 189, 381, 164, 397, 170, 385, 146, 386], p.fir[2], 0.4);
  shape([119, 377, 166, 369, 203, 373, 175, 373, 150, 377], p.ice, 0.45);
  // A little patch of alpine grass, at the edge of the ledge.
  for (let i = 0; i < 32; i++) {
    const x = 184 + ((13 * i) % 29),
      y = 371 + Math.max(0, x - 201) * 0.23;
    const tilt = Math.sin(i * 12) * 3,
      h = 4 + ((i * 7) % 11);
    daub(c, `M${x} ${y + 3}q0 -5 ${tilt} -${h}l2 ${h}Z`, i % 3 ? p.fir[3] : p.fir[2]);
  }
  for (let i = 0; i < 32; i++) {
    const x = 117 + rnd() * 23;
    daub(c, `M${x} 376l${rnd() * 8 - 4} ${-rnd() * 8} 2 9Z`, p.fir[4]);
  }
  const mask = sheet(0, 245, 1);
  wash(mask, 238, 135, 210, 112, ['#000826cc', '#00082ba0', '#02042158', '#02042100']);
  const lights = sheet(0, 250, 1);
  // A prepared falloff for each vertical fold. Only the height and phase change.
  const rib = sheet(0, 160, 1);
  const [a, b, g, h] = p.veil;
  const glow = rib.createLinearGradient(0, 0, 0, 160);
  for (const [k, v] of [
    [0, `${a}00`],
    [0.26, `${a}29`],
    [0.54, `${b}64`],
    [0.72, `${g}ae`],
    [0.79, `${h}fb`],
    [0.83, `${g}c1`],
    [0.9, `${b}36`],
    [1, `${b}00`],
  ])
    glow.addColorStop(k, v);
  rib.fillStyle = glow;
  for (let x = 0; x < 480; x++) {
    rib.globalAlpha = 0.68 + 0.13 * Math.cos(x * 0.45) + 0.11 * Math.sin(x * 1.76) + 0.08 * Math.sin(x * 0.15);
    rib.fillRect(x, 0, 1, 160);
  }
  return { p, sky: sky.canvas, cliffs: c.canvas, stars, lights, mask: mask.canvas, rib: rib.canvas };
}
function veil({ lights: c, rib }, t) {
  c.clearRect(0, 0, 480, 250);
  c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    const s = t * (k ? -0.61 : 0.44);
    for (let x = 0; x < 480; x += 2) {
      const a = (x / 480) * tau;
      const u = a + s * 0.64;
      const bend = 18 * Math.sin(a * 2.35 + s) + 9 * Math.sin(3.2 * a - s * 0.8);
      const base = (k ? 158 : 105) + (k ? 36 : 72) * Math.cos(a + 0.28 * Math.sin(s)) + bend;
      const y = base + (k ? 27 : 13) * Math.sin(1.7 * a + s);
      const h = 93 + 39 * Math.cos(1.8 * u) + 28 * Math.sin(4 * a - s) + 19 * Math.sin(7 * a + 0.58 * s);
      c.globalAlpha = (k ? 0.49 : 0.88) * (0.74 + 0.22 * Math.cos(2.6 * a + s));
      const start = x + 24 * Math.sin(s + x * 0.004) * Math.sin(a * 0.5);
      c.drawImage(rib, start, 0, 2, 160, x, y - 0.8 * h, 2, h);
    }
  }
}
function meteor(c, t) {
  const p = (t + 10.9) % 13.4;
  if (p > 1.02) return;
  c.save();
  c.globalAlpha = Math.sin((p * Math.PI) / 1.02);
  c.translate(335 - p * 243, 23 + p * 82);
  const beam = c.createLinearGradient(0, 0, 106, 0);
  beam.addColorStop(0, '#ffffff');
  beam.addColorStop(1, '#7effee00');
  daub(c, 'M0 -1.6L106 -36 0 1.6Z', beam);
  circle(c, 0, 0, 2.1, '#fff');
  c.restore();
}
let cache;
function background(c, t, palette) {
  const p = tones[palette] || tones[2];
  if (!cache || cache.p !== p) cache = paintLandscape(p);
  const { sky, cliffs, stars, lights, mask } = cache;
  c.drawImage(sky, 0, 0, 480, 480);
  veil(cache, t);
  c.save();
  c.globalCompositeOperation = 'screen';
  c.drawImage(lights.canvas, 0, 0, 480, 250);
  c.save();
  c.translate(0, 425);
  c.scale(1, -0.46);
  c.globalAlpha = 0.77;
  c.drawImage(lights.canvas, 0, 0);
  c.restore();
  // Irregular horizontal breaks in the reflected curtains.
  for (let i = 0; i < 55; i++) {
    const y = 312 + i * 2,
      x = 136 + ((i * 113) % 219);
    c.globalAlpha = 0.3 + 0.23 * Math.cos(i * 0.5 + t * 1.31);
    c.fillStyle = i % 4 ? p.veil[3] : p.light;
    c.fillRect(x + Math.sin(t * 1.9 + i) * 8, y, 9 + 8 * Math.sin(i * 3.54 + t), 1.25);
  }
  for (const [x, y, r, phase] of stars) {
    c.globalAlpha = 0.59 + 0.38 * Math.cos(phase + t * 1.26);
    circle(c, x, y, r, p.light);
  }
  c.restore();
  c.drawImage(mask, 0, 0);
  meteor(c, t);
  c.drawImage(cliffs, 0, 160, 480, 320);
}

// Blend only the background at the seam. Interpolate the stag's joints separately
// to keep the silhouette sharp even when his ears or neck move across the cut.
export function landscape(c, time, palette) {
  const t = time % 26.8;
  const start = 25.1;
  background(c, t, palette);
  let pose = stagPose(t);
  if (t > start) {
    const x = ease((t - start) / (26.8 - start));
    const other = sheet(0, 480, 1);
    background(other, t - 26.8, palette);
    c.save();
    c.globalAlpha = x;
    c.drawImage(other.canvas, 0, 0);
    c.restore();
    pose = mixStag(pose, stagPose(t - 26.8), x);
  }
  drawStag(c, tones[palette], pose);
}
