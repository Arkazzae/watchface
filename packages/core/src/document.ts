import { ExpressionError, expressionSources, parseExpression } from './expression.ts';
import { WFF_SOURCES } from './schema.ts';

/** Text per language. English is required and used when a translation is missing. */
export type Localized = { en: string } & Partial<Record<string, string>>;

export type DigitPart = 'hh_10' | 'hh_1' | 'mm_10' | 'mm_1';
export const DIGIT_PARTS: readonly DigitPart[] = ['hh_10', 'hh_1', 'mm_10', 'mm_1'];

export interface ImageLayer {
  type: 'image';
  art: string;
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
  color: string;
  font: string;
  /** Letter spacing in em. */
  spacing?: number;
  upper?: boolean;
  /** printf style: `%s` or `%d` takes the next value, `%%` is a percent sign. */
  template: string;
  values: string[];
}

/** Layers that depend on a user option. */
export interface ChoiceLayer {
  type: 'choice';
  option: string;
  cases: Record<string, Layer[]>;
}

export type Layer = ImageLayer | DigitsLayer | HandLayer | TextLayer | ChoiceLayer;

export interface FaceOption {
  id: string;
  name: Localized;
  default: string;
  choices: { id: string; name: Localized }[];
}

export interface FaceDocument {
  id: string;
  version: number;
  name: Localized;
  wff: 4;
  size: number;
  /** Local time shown in previews, `YYYY-MM-DDTHH:MM:SS`. */
  preview: string;
  options?: FaceOption[];
  active: Layer[];
  ambient: Layer[];
}

/** Where a baked artwork layer sits on the dial, in face pixels. */
export interface ArtPlacement {
  file: string;
  x: number;
  y: number;
  w: number;
  h: number;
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
  return WFF_SOURCES.has(name) || /^(CONFIGURATION|COMPLICATION)\.\w+$/.test(name);
}

class Checker {
  readonly errors: string[] = [];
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
      c.numbers(`${path}.box`, l.box, 4);
      c.number(`${path}.size`, l.size, 1);
      c.string(`${path}.color`, l.color, COLOR, 'a color like #rrggbb or #aarrggbb');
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
    default:
      c.error(`${path}.type`, `unknown layer type ${describe(l.type)}, expected image, digits, hand, text or choice`);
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
  if (f.wff !== 4) c.error('wff', `only Watch Face Format 4 is supported, got ${describe(f.wff)}`);
  c.integer('size', f.size, 1);
  if (c.string('preview', f.preview, LOCAL_TIME, 'a local time like 2033-03-21T20:33:38')) {
    if (Number.isNaN(new Date(f.preview).getTime())) c.error('preview', `${describe(f.preview)} is not a valid time`);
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
  checkLayers(c, 'ambient', f.ambient, options);
  return c.errors.length ? { ok: false, errors: c.errors } : { ok: true, face: input as unknown as FaceDocument };
}

/** Every layer in draw order, including those inside choices. */
export function* allLayers(layers: readonly Layer[]): Generator<Layer> {
  for (const l of layers) {
    yield l;
    if (l.type === 'choice') for (const ls of Object.values(l.cases)) yield* allLayers(ls);
  }
}
