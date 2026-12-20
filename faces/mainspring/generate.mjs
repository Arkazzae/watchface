// Run node faces/mainspring/generate.mjs && pnpm exec biome format --write faces/mainspring/face.json
// Locations here are cells of the drawing grid; the WFF document uses 480 px coordinates.
import { writeFileSync } from 'node:fs';
import { CELL, DATA_DATE_Y, DAYS, MONTHS, MOVING, PALETTE, TIME_X, TIME_Y, WORDS, weatherPosition } from './grid.ts';

const px = (a) => a.map((x) => x * CELL);
const image = (art, frame) => ({ type: 'image', art, frame });
const play = (art, props) => ({ type: 'sequence', art, fps: 12, ...props });
const tap = (art) => play(art, { play: 'tap', after: 'hide' });
const choose = (cases, other) => ({
  type: 'when',
  cases: cases.map(([test, layers]) => ({ if: test, layers })),
  else: other,
});
const when = (test, layers, other) => choose([[test, layers]], other);
const layout = (game, scene, data) => ({ type: 'choice', option: 'layout', cases: { game, scene, data } });
const rect = (x, y, w, h, k = '0', width) => ({ type: 'rect', box: px([x, y, w, h]), color: PALETTE[k], width });
const text = (font, box, h, template, values) => ({
  type: 'text',
  font,
  bitmap: true,
  box: px(box),
  size: h * CELL,
  template,
  values,
});
const line = (font, x, y, n, fmt, ...values) => text(font, [x, y - 2, 6 * n, 12], 12, fmt, values);
const centered = (font, y, fmt, ...values) => line(font, 21, y, 20, fmt, ...values);
const plaque = (font, x, y, n, fmt, ...values) => [
  rect(x - 2, y - 3, 6 * n + 4, 12),
  line(font, x, y, n, fmt, ...values),
];
const medium = (font, x, y, n, value, plate = true) => {
  const left = Math.round(x - (9 * n - 2) / 2);
  return [
    ...(plate ? [rect(left - 2, y - 2, 9 * n + 3, 17)] : []),
    text(font, [left - 1, y - 1, 9 * n, 15], 15, '%s', [value]),
  ];
};
// Bitmap text is centred by WFF. Adjust the part's width and backing plate when a digit changes.
const byLength = (value, max, draw) =>
  choose(
    Array.from({ length: max - 1 }, (_, i) => [`${value} < ${10 ** (i + 1)}`, draw(i + 1)]),
    draw(max),
  );

const hour = '[HOUR_0_23]',
  heart = '[HEART_RATE]',
  charge = '[BATTERY_PERCENT]',
  goal = '[STEP_GOAL]',
  steps = '[STEP_COUNT]';
const left = '([STEP_GOAL] - [STEP_COUNT])';
const asleep = `${hour} >= 23 || ${hour} < 6`;
const win = `${goal} > 0 && ${steps} >= ${goal}`;
const turning = `${hour} >= 6 && ${hour} < 23 && ${win}`;
const pl = '[LANGUAGE_CODE] == "pl"';
const day = '[DAY]';
const dim = `${charge} <= 10`;
const daySky = `${hour} >= 8 && ${hour} < 17`;
const moonlit = `${hour} >= 17 || ${hour} < 5`;
const daytime = `${daySky} ? 1 : 0`;
const sky = `${hour} >= 21 || ${hour} < 5 ? 0 : ${hour} < 8 ? 1 : ${hour} < 17 ? 2 : 3`;
const condition = (...codes) => codes.map((k) => `[WEATHER.CONDITION] == ${k}`).join(' || ');
const clear = condition(1, 8),
  rain = condition(4, 6, 12),
  snow = condition(5, 7, 10, 11),
  storm = condition(9),
  mist = condition(3, 13),
  cloudy = condition(2, 14, 15);
const weatherIcon = `${clear} ? (${daytime}) : ${rain} ? 3 : ${snow} ? 4 : ${mist} ? 5 : ${storm} ? 6 : 2`;
const weather = '[WEATHER.IS_AVAILABLE]';
const glass = [
  image('sky', sky),
  when(moonlit, [
    choose([
      [`!${weather} || ${clear}`, [image('stars')]],
      [cloudy, [image('stars', '1')]],
    ]),
    image('moon', '[MOON_PHASE_TYPE]'),
  ]),
  when(weather, [
    when(`${cloudy} || ${rain} || ${storm}`, [image('clouds', daytime)]),
    choose([
      [`${rain} || ${storm}`, [image('fall')]],
      [snow, [image('fall', '1')]],
      [mist, [image('fog', daytime)]],
    ]),
  ]),
  image('mullions'),
];
const entrance = choose(
  [
    [130, 'sprint'],
    [100, 'run'],
    [MOVING, 'jog'],
  ].map(([rate, name]) => [`${heart} >= ${rate}`, [play(name, { after: 'hide' })]]),
  [play('idle', { after: 'hide' })],
);
const damage = (show, fallback) =>
  choose(
    [
      [67, 'split'],
      [34, 'crack'],
    ].map(([pct, key]) => [`${goal} > 0 && ${steps} * 100 > ${pct} * ${goal}`, [show(key)]]),
    fallback,
  );
const actors = (which) => [
  image(`${which}Platform`, `${dim} ? 0 : 1`),
  image('lamp', `${dim} ? 0 : ${charge} <= 30 ? 1 : 2`),
  when(
    asleep,
    [
      when(win, [image('fallen')], [image('sleepKnot'), damage((key) => image(key))]),
      play('sleep', { play: ['visible', 'tap'] }),
    ],
    [
      when(
        win,
        [play('collapse'), play('victory')],
        [play('knot'), entrance, play('welding'), damage((key) => play(key))],
      ),
      when(
        win,
        [tap('encore')],
        [damage((key) => tap(key === 'split' ? 'strikeSplit' : 'strikeCracked'), [tap('strike')])],
      ),
    ],
  ),
];
const datePart = (source, table) => {
  const select = (lang) =>
    table[lang]
      .map((s, i, array) => (i === array.length - 1 ? `"${s}"` : `[${source}] == ${i + 1} ? "${s}" : `))
      .join('');
  return `${pl} ? (${select('pl')}) : (${select('en')})`;
};
const weekday = datePart('DAY_OF_WEEK', DAYS),
  month = datePart('MONTH', MONTHS);
const date = [weekday, day, month];
const localized = (key) => `${pl} ? "${WORDS.pl[key]}" : "${WORDS.en[key]}"`;
const gameSign = (n) => [line('sign', 19, 67, n, '%s', weekday), line('date', 19, 77, n, '%s %d', day, month)];
const sceneSign = (n) => [line('sign', 49, 63, n, '%s %d %s', ...date)];
const sign = (which) => {
  const draw = which === 'game' ? gameSign : sceneSign;
  const n = which === 'game' ? 5 : 9;
  return [image(`${which}Sign`, '[DAY] >= 10 ? 1 : 0'), when('[DAY] >= 10', draw(n + 1), draw(n))];
};
const time = (ambient) => [
  {
    type: 'digits',
    font: ambient ? 'outline' : 'brass',
    y: (TIME_Y + 12) * CELL,
    slots: ['hh_10', 'hh_1', 'mm_10', 'mm_1'].map((part, i) => [part, (TIME_X[i] + 7) * CELL]),
  },
  image(ambient ? 'ambient' : 'colon'),
];
const temp = 'round([WEATHER.TEMPERATURE])';
const stacked = `${temp} <= -10 || ${temp} >= 100`;
const temperature = (n) => {
  const { x, y } = weatherPosition(n);
  return line('inkw', x, y, n, '%d°', temp);
};
const unread = '[UNREAD_NOTIFICATION_COUNT]';
const tools = [
  image('band'),
  when(
    weather,
    [
      when('[WEATHER.CONDITION] > 0', [
        { ...image('weather', weatherIcon), shift: [`${stacked} ? 30 : 0`, `${stacked} ? -15 : 0`] },
      ]),
      choose(
        [
          [`${temp} <= -100`, [temperature(5)]],
          [stacked, [temperature(4)]],
          [`${temp} < 0 || ${temp} >= 10`, [temperature(3)]],
        ],
        [temperature(2)],
      ),
    ],
    [line('ink5', 44, 15, 3, '--°')],
  ),
  image('tube', `clamp(${unread}, 0, 3)`),
  choose(
    [
      [`${unread} <= 0`, [line('ink4', 114, 12, 1, '0')]],
      [`${unread} < 10`, [line('inkw', 114, 12, 1, '%d', unread)]],
    ],
    [line('inkw', 112, 13, 2, '%d', `clamp(${unread}, 0, 99)`)],
  ),
];
function bar(which, x, y, w) {
  const width = `${goal} > 0 && ${steps} < ${goal} ? round(${w - 15} * ${left} / ${goal}) * 3 : 0`;
  return [image(`${which}Bar`), ...['h', 'g', 'f'].map((k, i) => rect(x + 13, y + 2 + i, w - 15, 1, k, width))];
}
const seconds = (data) => [
  { ...image('seconds', '[SECOND] % 4'), ...(data ? { shift: ['6', '3'] } : {}) },
  line('drum', data ? 77 : 75, data ? 142 : 141, 2, '%d%d', 'floor([SECOND] / 10)', '[SECOND] % 10'),
];
const gauge = `${heart} > 0 ? clamp(floor(${heart} / 2) - 19, 1, 81) : 0`;
const energy = `round(${charge} / 10) + (${charge} > 15 ? 1 : 0)`;
const game = [
  ...actors('game'),
  ...sign('game'),
  ...tools,
  ...time(false),
  ...bar('game', 22, 56, 90),
  choose(
    [
      [win, [when(pl, [line('inkk', 115, 56, 6, WORDS.pl.fixedGame)], [line('inkk', 115, 56, 5, WORDS.en.fixedGame)])]],
      [`${goal} > 0`, [byLength(left, 6, (n) => [line('inkh', 115, 56, n, '%d', left)])]],
    ],
    [line('inkk', 115, 56, 2, '--')],
  ),
  image('gauge', gauge),
  choose(
    [
      [`${heart} <= 0`, plaque('inkk', 33, 131, 2, '--')],
      [`${heart} >= 130`, plaque('inkg', 33, 131, 3, '%d', heart)],
    ],
    [byLength(heart, 3, (n) => plaque('inkk', 33, 131, n, '%d', heart))],
  ),
  image('cell', energy),
  when(
    `${charge} <= 15`,
    [byLength(charge, 2, (n) => plaque('inkg', 132 - 6 * (n + 1), 131, n + 1, '%d%%', charge))],
    [byLength(charge, 3, (n) => plaque('inkk', 132 - 6 * (n + 1), 131, n + 1, '%d%%', charge))],
  ),
  ...seconds(false),
  byLength(steps, 6, (n) => plaque('inkd', 90, 141, n, '%d', steps)),
];
const scene = [...actors('scene'), ...time(false), ...sign('scene')];
const data = [
  ...tools,
  ...time(false),
  image('pressure', gauge),
  choose(
    [
      [`${heart} <= 0`, medium('mint', 34, 87, 2, '"--"')],
      [`${heart} >= 130`, medium('coral', 34, 87, 3, heart)],
    ],
    [byLength(heart, 3, (n) => medium('mint', 34, 87, n, heart))],
  ),
  ...plaque('ink5', 30, 103, 3, WORDS.en.bpm),
  image('energy', energy),
  when(
    `${charge} <= 15`,
    [byLength(charge, 2, (n) => medium('coral', 126, 87, n, charge))],
    [byLength(charge, 3, (n) => medium('mint', 126, 87, n, charge))],
  ),
  ...plaque('ink5', 121, 103, 1, '%%'),
  choose(
    [
      [win, [centered('inkk', 66, '%s', localized('fixed'))]],
      [
        `${goal} > 0`,
        [
          byLength(left, 6, (n) => medium('coral', 80, 62, n, left, false)),
          centered('inkh', 76, '%s', localized('left')),
        ],
      ],
    ],
    [centered('inkk', 66, '--')],
  ),
  ...bar('data', 50, 86, 62),
  centered('inkd', 96, '%d/%d', steps, goal),
  centered('ink7', DATA_DATE_Y, '%s %d %s', ...date),
  ...seconds(true),
];
const gears = ['left', 'small', 'right'];
const face = {
  id: 'mainspring',
  version: 2,
  name: { en: 'Mainspring', pl: 'Sprężyna' },
  category: 'gaming',
  wff: 4,
  size: 480,
  preview: '2026-12-17T10:08:36',
  options: [
    {
      id: 'layout',
      name: { en: 'Layout', pl: 'Układ' },
      default: 'game',
      choices: [
        { id: 'game', name: { en: 'Game', pl: 'Gra' } },
        { id: 'scene', name: { en: 'Scene', pl: 'Scena' } },
        { id: 'data', name: { en: 'Data', pl: 'Dane' } },
      ],
    },
  ],
  active: [
    ...glass,
    layout([image('shafts')], [image('shafts')], []),
    when(turning, [play('great'), ...gears.map((name) => play(name))], [image('great'), image('fixedGears')]),
    layout(game, scene, data),
  ],
  ambient: time(true),
};
writeFileSync(new URL('./face.json', import.meta.url), `${JSON.stringify(face, null, 2)}\n`);
