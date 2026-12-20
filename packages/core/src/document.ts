import { ExpressionError, expressionSources, parseExpression } from './expression.ts';
import { isWffSource } from './schema.ts';

/** Text per language. English is required and used when a translation is missing. */
export type Localized = { en: string } & Partial<Record<string, string>>;

export type DigitPart = 'hh_10' | 'hh_1' | 'mm_10' | 'mm_1';
export const DIGIT_PARTS: readonly DigitPart[] = ['hh_10', 'hh_1', 'mm_10', 'mm_1'];

export interface ImageLayer {
  type: 'image';
  art: string;
  /** Moves the image by `[x, y]` face pixels, both expressions. */
  shift?: [string, string];
  /** For art with frames: which frame to show, an expression such as `[SECOND] % 2`. Others show frame 0. */
  frame?: string;
}

/** Clock digits drawn from a baked bitmap font, one cell per slot centred on x. */
export interface DigitsLayer {
  type: 'digits';
  font: string;
  y: number;
  slots: [DigitPart, number][];
}

export interface HandLayer {
  type: 'hand';
  art: string;
  pivot: [number, number];
  /** Angle in degrees, clockwise. */
  angle: string;
}

export interface TextLayer {
  type: 'text';
  box: [number, number, number, number];
  size: number;
  /** Not used with a bitmap font, whose glyphs carry their own colors. */
  color?: string;
  font: string;
  /** `font` names a bitmap font from the art module instead of a TrueType file; `size` is the glyph height. */
  bitmap?: boolean;
  /** Letter spacing in em. */
  spacing?: number;
  upper?: boolean;
  /** printf style: `%s` or `%d` takes the next value, `%%` is a percent sign. */
  template: string;
  values: string[];
}

/** A stroked arc, 0 degrees at twelve o'clock, clockwise. Start and end are expressions. */
export interface ArcLayer {
  type: 'arc';
  center: [number, number];
  radius: number;
  thickness: number;
  color: string;
  start: string;
  end: string;
}

/** A filled rectangle; `width` is an expression when the rectangle shows a value. */
export interface RectLayer {
  type: 'rect';
  box: [number, number, number, number];
  color: string;
  width?: string;
}

/** Layers that depend on a user option. */
export interface ChoiceLayer {
  type: 'choice';
  option: string;
  cases: Record<string, Layer[]>;
}

/** Layers chosen by data: the first case whose expression is not 0 is drawn, otherwise `else`. */
export interface WhenLayer {
  type: 'when';
  cases: { if: string; layers: Layer[] }[];
  else?: Layer[];
}

export type Trigger = 'visible' | 'tap';
export const TRIGGERS: readonly Trigger[] = ['visible', 'tap'];
export const BEFORE = ['still', 'first', 'hide'] as const;
export const AFTER = ['last', 'still', 'first', 'hide'] as const;

/**
 * The frames of an art entry played as an animation. By default it plays once when the screen
 * comes on and then rests on its last frame.
 */
export interface SequenceLayer {
  type: 'sequence';
  art: string;
  /** Frames per second, 1 to 60. */
  fps: number;
  /** Default `visible`: when the screen comes on, and when a `when` case holding it starts to show. */
  play?: Trigger | Trigger[];
  /** Seconds between the trigger and the first frame. */
  delay?: number;
  /** Default 1. */
  loops?: number | 'forever';
  /** Seconds the last frame stays between loops, with `loops: "forever"`. */
  pause?: number;
  /** Shown during `delay` the first time the face loads. Default `hide` or `first` when `after` is, else `still`. */
  before?: (typeof BEFORE)[number];
  /** Shown after the last loop. Default `last`, which holds the last frame; the others replace it. */
  after?: (typeof AFTER)[number];
  /** The frame that `still` means, also the part's thumbnail. Default the last frame. */
  still?: number;
}

export type Layer =
  ImageLayer | DigitsLayer | HandLayer | TextLayer | ArcLayer | RectLayer | ChoiceLayer | WhenLayer | SequenceLayer;

export interface FaceOption {
  id: string;
  name: Localized;
  default: string;
  choices: { id: string; name: Localized }[];
}

/** A user-selected short text replaces the underlying active reading in this rectangle. */
export interface ShortTextSlot {
  slotId: number;
  name: Localized;
  box: [number, number, number, number];
  color: string;
}

/** Where a face is listed in the watch app and the release. */
export const CATEGORIES = ['gaming', 'sci-fi', 'fantasy', 'useful', 'sport', 'classic'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface FaceDocument {
  id: string;
  version: number;
  name: Localized;
  category: Category;
  wff: 4;
  size: number;
  /** Local time shown in previews, `YYYY-MM-DDTHH:MM:SS`. */
  preview: string;
  variant?: { family: string; color: Localized; swatch: string; order: number };
  animation?: { art: string; file: string; frames: number; size: number };
  options?: FaceOption[];
  complications?: ShortTextSlot[];
  active: Layer[];
  ambient: Layer[];
}

/** Where a baked artwork layer sits on the dial, in face pixels. */
export interface ArtPlacement {
  /** The picture, or the first frame. */
  file: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Art with frames: one file per frame, all in the same box. Equal frames share a file. */
  frames?: string[];
}

export interface BitmapFontMeta {
  w: number;
  h: number;
  /** Character to resource name. */
  glyphs: Record<string, string>;
}

/** What baking produced: placements of artwork and the bitmap fonts. */
export interface BakeMeta {
  art: Record<string, ArtPlacement>;
  fonts: Record<string, BitmapFontMeta>;
}

export type ValidationResult = { ok: true; face: FaceDocument } | { ok: false; errors: string[] };

const ID = /^[a-z][a-z0-9_]*$/;
const COLOR = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const describe = (v: unknown) => (v === undefined ? 'nothing' : JSON.stringify(v));

/** Sources an expression may read: WFF data sources, user options and complications. */
function knownSource(name: string): boolean {
  return isWffSource(name) || /^(CONFIGURATION|COMPLICATION)\.\w+$/.test(name);
}

/** Sources that change every second; the always-on view updates once a minute. */
const PER_SECOND =
  /^(?:SECOND|SECOND_Z|SECOND_TENS_DIGIT|SECOND_UNITS_DIGIT|SECOND_MILLISECOND|MILLISECOND|MINUTE_SECOND|SECONDS_IN_DAY|SECONDS_SINCE_EPOCH|UTC_TIMESTAMP)$/;

class Checker {
  readonly errors: string[] = [];
  /** Set while checking the always-on layers. */
  ambient = false;
  error(path: string, message: string) {
    this.errors.push(`${path}: ${message}`);
  }
  object(path: string, v: unknown): v is Json {
    if (isObject(v)) return true;
    this.error(path, `expected an object, got ${describe(v)}`);
    return false;
  }
  array(path: string, v: unknown): v is unknown[] {
    if (Array.isArray(v)) return true;
    this.error(path, `expected an array, got ${describe(v)}`);
    return false;
  }
  string(path: string, v: unknown, pattern?: RegExp, hint?: string): v is string {
    if (typeof v !== 'string') {
      this.error(path, `expected a string, got ${describe(v)}`);
      return false;
    }
    if (pattern && !pattern.test(v)) {
      this.error(path, `${describe(v)} is not ${hint}`);
      return false;
    }
    return true;
  }
  number(path: string, v: unknown, min = Number.NEGATIVE_INFINITY): v is number {
    if (!isNumber(v)) {
      this.error(path, `expected a number, got ${describe(v)}`);
      return false;
    }
    if (v < min) {
      this.error(path, `must be at least ${min}, got ${v}`);
      return false;
    }
    return true;
  }
  integer(path: string, v: unknown, min: number): v is number {
    if (!this.number(path, v, min)) return false;
    if (Number.isInteger(v)) return true;
    this.error(path, `expected a whole number, got ${v}`);
    return false;
  }
  numbers(path: string, v: unknown, count: number): boolean {
    if (!this.array(path, v)) return false;
    if (v.length !== count || !v.every(isNumber)) {
      this.error(path, `expected ${count} numbers, got ${describe(v)}`);
      return false;
    }
    return true;
  }
  localized(path: string, v: unknown) {
    if (!this.object(path, v)) return;
    if (typeof v.en !== 'string' || v.en === '') this.error(`${path}.en`, 'an English text is required');
    for (const [lang, text] of Object.entries(v)) {
      if (typeof text !== 'string') this.error(`${path}.${lang}`, `expected a string, got ${describe(text)}`);
    }
  }
  expression(path: string, v: unknown) {
    if (!this.string(path, v)) return;
    try {
      for (const name of expressionSources(parseExpression(v))) {
        if (!knownSource(name)) this.error(path, `unknown data source [${name}] in "${v}"`);
        else if (this.ambient && PER_SECOND.test(name)) {
          this.error(path, `[${name}] changes every second, which the always-on view does not show`);
        }
      }
    } catch (e) {
      if (!(e instanceof ExpressionError)) throw e;
      this.error(path, e.message);
    }
  }
}

function checkLayers(c: Checker, path: string, layers: unknown, options: Map<string, Set<string>>) {
  if (!c.array(path, layers)) return;
  layers.forEach((layer, i) => {
    checkLayer(c, `${path}[${i}]`, layer, options);
  });
}

function checkLayer(c: Checker, path: string, l: unknown, options: Map<string, Set<string>>) {
  if (!c.object(path, l)) return;
  switch (l.type) {
    case 'image':
      c.string(`${path}.art`, l.art);
      if (l.shift !== undefined) {
        if (!Array.isArray(l.shift) || l.shift.length !== 2) {
          c.error(`${path}.shift`, `expected [x, y] expressions, got ${describe(l.shift)}`);
        } else {
          c.expression(`${path}.shift[0]`, l.shift[0]);
          c.expression(`${path}.shift[1]`, l.shift[1]);
        }
      }
      if (l.frame !== undefined) c.expression(`${path}.frame`, l.frame);
      return;
    case 'hand':
      c.string(`${path}.art`, l.art);
      c.numbers(`${path}.pivot`, l.pivot, 2);
      c.expression(`${path}.angle`, l.angle);
      return;
    case 'digits':
      c.string(`${path}.font`, l.font);
      c.number(`${path}.y`, l.y);
      if (c.array(`${path}.slots`, l.slots)) {
        l.slots.forEach((slot, i) => {
          const p = `${path}.slots[${i}]`;
          if (!Array.isArray(slot) || slot.length !== 2 || !isNumber(slot[1])) {
            c.error(p, `expected [part, x], got ${describe(slot)}`);
          } else if (!DIGIT_PARTS.includes(slot[0])) {
            c.error(p, `unknown digit ${describe(slot[0])}, expected one of ${DIGIT_PARTS.join(', ')}`);
          }
        });
      }
      return;
    case 'text': {
      // The watch places text parts at whole pixels; a fraction moves the text to the top of the screen.
      if (c.numbers(`${path}.box`, l.box, 4) && !(l.box as number[]).every(Number.isInteger)) {
        c.error(`${path}.box`, `expected whole pixels, got ${describe(l.box)}`);
      }
      c.number(`${path}.size`, l.size, 1);
      if (l.bitmap !== undefined && typeof l.bitmap !== 'boolean') c.error(`${path}.bitmap`, 'expected true or false');
      if (l.bitmap === true) {
        if (l.color !== undefined) c.error(`${path}.color`, 'a bitmap font has its own colors, leave color out');
      } else c.string(`${path}.color`, l.color, COLOR, 'a color like #rrggbb or #aarrggbb');
      c.string(`${path}.font`, l.font);
      if (l.spacing !== undefined) c.number(`${path}.spacing`, l.spacing);
      if (l.upper !== undefined && typeof l.upper !== 'boolean') c.error(`${path}.upper`, 'expected true or false');
      if (c.string(`${path}.template`, l.template) && c.array(`${path}.values`, l.values)) {
        l.values.forEach((v, i) => {
          c.expression(`${path}.values[${i}]`, v);
        });
        const template = l.template.replace(/%%/g, '');
        const slots = template.match(/%[sd]/g)?.length ?? 0;
        if (/%(?![sd])/.test(template)) c.error(`${path}.template`, 'only %s, %d and %% are supported');
        if (slots !== l.values.length) {
          c.error(`${path}.values`, `the template has ${slots} placeholders, but ${l.values.length} values are given`);
        }
      }
      return;
    }
    case 'arc':
      c.numbers(`${path}.center`, l.center, 2);
      c.number(`${path}.radius`, l.radius, 0);
      c.number(`${path}.thickness`, l.thickness, 0);
      c.string(`${path}.color`, l.color, COLOR, 'a color like #rrggbb or #aarrggbb');
      c.expression(`${path}.start`, l.start);
      c.expression(`${path}.end`, l.end);
      return;
    case 'rect':
      if (c.numbers(`${path}.box`, l.box, 4)) {
        const [, , w, h] = l.box as number[];
        if ((w as number) <= 0 || (h as number) <= 0) c.error(`${path}.box`, 'width and height must be above 0');
      }
      c.string(`${path}.color`, l.color, COLOR, 'a color like #rrggbb or #aarrggbb');
      if (l.width !== undefined) c.expression(`${path}.width`, l.width);
      return;
    case 'choice': {
      if (!c.string(`${path}.option`, l.option)) return;
      const choices = options.get(l.option);
      if (!choices) {
        c.error(`${path}.option`, `no option with id ${describe(l.option)}`);
        return;
      }
      if (!c.object(`${path}.cases`, l.cases)) return;
      for (const [id, layers] of Object.entries(l.cases)) {
        if (!choices.has(id)) c.error(`${path}.cases.${id}`, `option "${l.option}" has no choice "${id}"`);
        checkLayers(c, `${path}.cases.${id}`, layers, options);
      }
      return;
    }
    case 'when': {
      if (c.array(`${path}.cases`, l.cases)) {
        if (l.cases.length === 0) c.error(`${path}.cases`, 'needs at least one case');
        l.cases.forEach((k, i) => {
          const p = `${path}.cases[${i}]`;
          if (!c.object(p, k)) return;
          c.expression(`${p}.if`, k.if);
          checkLayers(c, `${p}.layers`, k.layers, options);
        });
      }
      if (l.else !== undefined) checkLayers(c, `${path}.else`, l.else, options);
      return;
    }
    case 'sequence': {
      if (c.ambient) c.error(path, 'the always-on view does not play sequences, show a still image instead');
      c.string(`${path}.art`, l.art);
      if (c.integer(`${path}.fps`, l.fps, 1) && l.fps > 60) c.error(`${path}.fps`, `must be at most 60, got ${l.fps}`);
      if (l.play !== undefined) {
        const play = Array.isArray(l.play) ? l.play : [l.play];
        if (!play.length || play.some((t) => !TRIGGERS.includes(t)) || new Set(play).size !== play.length) {
          c.error(`${path}.play`, `expected ${TRIGGERS.join(' or ')}, or a list of both, got ${describe(l.play)}`);
        }
      }
      if (l.delay !== undefined) c.number(`${path}.delay`, l.delay, 0);
      if (l.loops !== undefined && l.loops !== 'forever') c.integer(`${path}.loops`, l.loops, 1);
      if (l.pause !== undefined && c.number(`${path}.pause`, l.pause, 0) && l.loops !== 'forever') {
        c.error(`${path}.pause`, 'only a sequence with loops "forever" pauses');
      }
      if (l.before !== undefined && !BEFORE.includes(l.before as never)) {
        c.error(`${path}.before`, `${describe(l.before)} is not one of ${BEFORE.join(', ')}`);
      }
      if (l.after !== undefined && !AFTER.includes(l.after as never)) {
        c.error(`${path}.after`, `${describe(l.after)} is not one of ${AFTER.join(', ')}`);
      }
      if (l.still !== undefined) c.integer(`${path}.still`, l.still, 0);
      return;
    }
    default:
      c.error(
        `${path}.type`,
        `unknown layer type ${describe(l.type)}, expected image, digits, hand, text, arc, rect, choice, when or sequence`,
      );
  }
}

/** Checks a parsed face.json. Errors name the path, for example `active[3].cases.body[1].values[1]`. */
export function validateFace(input: unknown): ValidationResult {
  const c = new Checker();
  if (!c.object('face', input)) return { ok: false, errors: c.errors };
  const f = input;
  c.string('id', f.id, ID, 'a lowercase id (letters, digits, underscores)');
  c.integer('version', f.version, 1);
  c.localized('name', f.name);
  if (!CATEGORIES.includes(f.category as Category)) {
    c.error('category', `${describe(f.category)} is not one of ${CATEGORIES.join(', ')}`);
  }
  if (f.wff !== 4) c.error('wff', `only Watch Face Format 4 is supported, got ${describe(f.wff)}`);
  c.integer('size', f.size, 1);
  if (c.string('preview', f.preview, LOCAL_TIME, 'a local time like 2033-03-21T20:33:38')) {
    if (Number.isNaN(new Date(f.preview).getTime())) c.error('preview', `${describe(f.preview)} is not a valid time`);
  }

  if (f.variant !== undefined && c.object('variant', f.variant)) {
    c.string('variant.family', f.variant.family, ID, 'a lowercase family id');
    c.localized('variant.color', f.variant.color);
    c.string('variant.swatch', f.variant.swatch, /^#[a-fA-F0-9]{6}$/, 'an RGB swatch like #38dbe0');
    c.integer('variant.order', f.variant.order, 0);
  }
  if (f.animation !== undefined && c.object('animation', f.animation)) {
    c.string('animation.art', f.animation.art, ID, 'the first active image id');
    c.string('animation.file', f.animation.file, /^[a-z][a-z0-9_]*\.webp$/, 'an animated WebP resource name');
    c.integer('animation.frames', f.animation.frames, 2);
    c.integer('animation.size', f.animation.size, 1);
    const first = Array.isArray(f.active) ? f.active[0] : undefined;
    if (
      first?.type !== 'image' ||
      first.art !== f.animation.art ||
      first.shift !== undefined ||
      first.frame !== undefined
    ) {
      c.error('animation.art', 'must reference a stationary image at active[0]');
    }
  }

  if (f.complications !== undefined && c.array('complications', f.complications)) {
    if (f.complications.length > 8) c.error('complications', 'at most 8 slots are supported');
    const ids = new Set<number>();
    for (const [i, slot] of f.complications.entries()) {
      const p = `complications[${i}]`;
      if (!c.object(p, slot)) continue;
      if (c.integer(`${p}.slotId`, slot.slotId, 0)) {
        if (ids.has(slot.slotId)) c.error(`${p}.slotId`, 'duplicate slot id');
        ids.add(slot.slotId);
      }
      c.localized(`${p}.name`, slot.name);
      c.string(`${p}.color`, slot.color, COLOR, 'a color like #rrggbb or #aarrggbb');
      if (c.numbers(`${p}.box`, slot.box, 4)) {
        const [x, y, w, h] = slot.box as ShortTextSlot['box'];
        if (
          ![x, y, w, h].every(Number.isInteger) ||
          x < 0 ||
          y < 0 ||
          w <= 0 ||
          h <= 0 ||
          (isNumber(f.size) && (x + w > f.size || y + h > f.size))
        ) {
          c.error(`${p}.box`, 'expected a nonempty rectangle in whole pixels inside the face');
        }
      }
    }
  }
  const options = new Map<string, Set<string>>();
  if (f.options !== undefined && c.array('options', f.options)) {
    f.options.forEach((o, i) => {
      const p = `options[${i}]`;
      if (!c.object(p, o)) return;
      if (!c.string(`${p}.id`, o.id, ID, 'a lowercase id (letters, digits, underscores)')) return;
      if (options.has(o.id)) c.error(`${p}.id`, `duplicate option id "${o.id}"`);
      c.localized(`${p}.name`, o.name);
      const ids = new Set<string>();
      if (c.array(`${p}.choices`, o.choices)) {
        if (o.choices.length === 0) c.error(`${p}.choices`, 'needs at least one choice');
        o.choices.forEach((ch, j) => {
          const q = `${p}.choices[${j}]`;
          if (!c.object(q, ch) || !c.string(`${q}.id`, ch.id, ID, 'a lowercase id (letters, digits, underscores)')) {
            return;
          }
          if (ids.has(ch.id)) c.error(`${q}.id`, `duplicate choice id "${ch.id}"`);
          ids.add(ch.id);
          c.localized(`${q}.name`, ch.name);
        });
      }
      if (c.string(`${p}.default`, o.default) && !ids.has(o.default)) {
        c.error(`${p}.default`, `"${o.default}" is not one of the choices`);
      }
      options.set(o.id, ids);
    });
  }

  checkLayers(c, 'active', f.active, options);
  c.ambient = true;
  checkLayers(c, 'ambient', f.ambient, options);
  return c.errors.length ? { ok: false, errors: c.errors } : { ok: true, face: input as unknown as FaceDocument };
}

/** Every layer in draw order, including those inside choices and `when` cases. */
export function* allLayers(layers: readonly Layer[]): Generator<Layer> {
  for (const l of layers) {
    yield l;
    if (l.type === 'choice') for (const ls of Object.values(l.cases)) yield* allLayers(ls);
    if (l.type === 'when') {
      for (const k of l.cases) yield* allLayers(k.layers);
      yield* allLayers(l.else ?? []);
    }
  }
}
