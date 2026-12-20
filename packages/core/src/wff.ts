// Face document and bake results to Watch Face Format files. Shared by the CLI and the studio.

import { beforeState, stillFrame, triggers } from './animation.ts';
import {
  type ArtPlacement,
  allLayers,
  type BakeMeta,
  type FaceDocument,
  type Layer,
  type Localized,
  type SequenceLayer,
  type ShortTextSlot,
} from './document.ts';
import { evaluate, expressionSources, parseExpression } from './expression.ts';
import { el, inline, type XmlElement, xmlDocument } from './xml.ts';

export interface AppConfig {
  /** Prefix of every face package. */
  appId: string;
}

/** Watch Face Push requires this package name pattern. */
export function androidPackage(appId: string, face: Pick<FaceDocument, 'id'>): string {
  return `${appId}.watchfacepush.${face.id}`;
}

/** Names of art, frames and bitmap fonts the face uses that baking did not produce. */
export function missingArtwork(face: FaceDocument, meta: BakeMeta): string[] {
  const missing = new Set<string>();
  for (const l of allLayers([...face.active, ...face.ambient])) {
    if ((l.type === 'image' || l.type === 'hand') && !meta.art[l.art]) missing.add(`art "${l.art}"`);
    if ((l.type === 'sequence' || (l.type === 'image' && l.frame !== undefined)) && !meta.art[l.art]?.frames) {
      missing.add(`art "${l.art}" with frames`);
    }
    const frames = l.type === 'sequence' ? meta.art[l.art]?.frames : undefined;
    if (l.type === 'sequence' && frames && stillFrame(l, frames.length) >= frames.length) {
      missing.add(`frame ${l.still} of art "${l.art}"`);
    }
    if ((l.type === 'digits' || (l.type === 'text' && l.bitmap)) && !meta.fonts[l.font]) {
      missing.add(`bitmap font "${l.font}"`);
    }
  }
  return [...missing];
}

/** TrueType fonts the face uses for text, to copy into res/font. */
export function textFonts(face: FaceDocument): string[] {
  const fonts = new Set<string>();
  for (const l of allLayers([...face.active, ...face.ambient])) if (l.type === 'text' && !l.bitmap) fonts.add(l.font);
  return [...fonts];
}

export interface WffOutput {
  /** Path inside the Android project to file contents. */
  files: Record<string, string>;
  watchFace: XmlElement;
}

/** The value of an expression that reads no data, or undefined. */
function constant(expression: string): number | undefined {
  if (expressionSources(parseExpression(expression)).length) return undefined;
  return Number(evaluate(expression, {}));
}

function placement(meta: BakeMeta, art: string) {
  const m = meta.art[art];
  if (!m) throw new Error(`art "${art}" was not baked`);
  return m;
}

export function wffFiles(face: FaceDocument, meta: BakeMeta, config: AppConfig): WffOutput {
  const S = face.size;
  const full = { x: 0, y: 0, width: S, height: S };
  const strings = new Map<string, Localized>();
  const str = (key: string, name: Localized) => {
    strings.set(key, name);
    return key;
  };
  let groupNo = 0;

  /** A Condition that shows the first case whose expression holds, else `otherwise`. */
  const condition = (prefix: string, cases: [string, XmlElement][], otherwise?: XmlElement) =>
    el('Condition', {}, [
      el(
        'Expressions',
        {},
        cases.map(([expression], i) => el('Expression', { name: `${prefix}${i}` }, expression)),
      ),
      cases.map(([, child], i) => el('Compare', { expression: `${prefix}${i}` }, child)),
      otherwise && el('Default', {}, otherwise),
    ]);

  const layer = (l: Layer): XmlElement => {
    switch (l.type) {
      case 'image': {
        const m = placement(meta, l.art);
        if (face.animation && l === face.active[0]) {
          if (m.x !== 0 || m.y !== 0 || m.w !== S || m.h !== S) {
            throw new Error('The animation poster must cover the entire face');
          }
          return el('PartAnimatedImage', full, [
            el('AnimationController', {
              play: 'ON_VISIBLE',
              repeat: 'TRUE',
              resumePlayBack: 'TRUE',
              beforePlaying: 'THUMBNAIL',
              afterPlaying: 'THUMBNAIL',
            }),
            el('AnimatedImage', { format: 'WEBP', resource: face.animation.file.slice(0, -5), thumbnail: m.file }),
            el('Thumbnail', { resource: m.file }),
          ]);
        }
        const image = (file: string) => {
          const shift = (l.shift ?? []).map((v, i) =>
            el('Transform', { target: i ? 'y' : 'x', value: `${i ? m.y : m.x} + (${v})` }),
          );
          return el('PartImage', { x: m.x, y: m.y, width: m.w, height: m.h }, [shift, el('Image', { resource: file })]);
        };
        const frames = l.frame === undefined ? undefined : m.frames;
        if (!frames) return image(m.file);
        return condition(
          'f',
          frames.slice(1).map((file, i) => [`(${l.frame}) == ${i + 1}`, image(file)]),
          image(frames[0] as string),
        );
      }
      case 'sequence':
        return sequence(l, placement(meta, l.art));
      case 'when':
        return condition(
          'c',
          l.cases.map((k) => [k.if, group('', k.layers)]),
          l.else && group('', l.else),
        );
      case 'hand': {
        const m = placement(meta, l.art);
        const [px, py] = l.pivot;
        // WFF pivots are fractions of the part, so they can lie outside 0..1.
        const pivotX = +((px - m.x) / m.w).toFixed(5);
        const pivotY = +((py - m.y) / m.h).toFixed(5);
        return el('PartImage', { x: m.x, y: m.y, width: m.w, height: m.h, pivotX, pivotY }, [
          el('Transform', { target: 'angle', value: l.angle }),
          el('Image', { resource: m.file }),
        ]);
      }
      case 'digits': {
        const f = meta.fonts[l.font];
        if (!f) throw new Error(`bitmap font "${l.font}" was not baked`);
        return el(
          'DigitalClock',
          full,
          l.slots.map(([part, x]) =>
            el(
              'TimeText',
              {
                format: part,
                hourFormat: 'SYNC_TO_DEVICE',
                align: 'CENTER',
                x: Math.round(x - f.w / 2),
                y: Math.round(l.y - f.h / 2),
                width: f.w,
                height: f.h,
              },
              el('BitmapFont', { family: l.font, size: f.h }),
            ),
          ),
        );
      }
      case 'text': {
        const [x, y, width, height] = l.box;
        // A Template needs at least one Parameter, so fixed text goes in as it is.
        let body: XmlElement | string = l.values.length
          ? inline('Template', {}, [l.template, ...l.values.map((v) => el('Parameter', { expression: v }))])
          : l.template.replace(/%%/g, '%');
        if (l.upper) body = inline('Upper', {}, body);
        const font = l.bitmap
          ? inline('BitmapFont', { family: l.font, size: l.size, letterSpacing: l.spacing }, body)
          : inline('Font', { family: l.font, size: l.size, color: l.color, letterSpacing: l.spacing }, body);
        return el('PartText', { x, y, width, height }, el('Text', { align: 'CENTER', maxLines: 1 }, font));
      }
      case 'arc': {
        const [cx, cy] = l.center;
        const attrs: Record<string, number> = {
          centerX: cx,
          centerY: cy,
          width: l.radius * 2,
          height: l.radius * 2,
        };
        // An angle that follows data starts equal to the other one, so the arc is empty until it is set.
        const start = constant(l.start);
        const end = constant(l.end);
        attrs.startAngle = +(start ?? end ?? 0).toFixed(3);
        attrs.endAngle = +(end ?? start ?? 0).toFixed(3);
        return el(
          'PartDraw',
          full,
          el('Arc', attrs, [
            el('Stroke', { color: l.color, thickness: l.thickness, cap: 'BUTT' }),
            start === undefined && el('Transform', { target: 'startAngle', value: l.start }),
            end === undefined && el('Transform', { target: 'endAngle', value: l.end }),
          ]),
        );
      }
      case 'rect': {
        const [x, y, width, height] = l.box;
        const transforms = l.width === undefined ? [] : [el('Transform', { target: 'width', value: l.width })];
        return el(
          'PartDraw',
          full,
          el('Rectangle', { x, y, width, height }, [el('Fill', { color: l.color }), transforms]),
        );
      }
      case 'choice':
        return el(
          'ListConfiguration',
          { id: l.option },
          Object.entries(l.cases).map(([id, layers]) => el('ListOption', { id }, group(`${l.option}_${id}`, layers))),
        );
    }
  };
  const sequence = (l: SequenceLayer, m: ArtPlacement) => {
    const frames = m.frames ?? [m.file];
    const still = frames[stillFrame(l, frames.length)];
    const option = (state: string) =>
      ({ still: 'THUMBNAIL', first: 'FIRST_FRAME', hide: 'HIDE', last: 'DO_NOTHING' })[state];
    const forever = l.loops === 'forever';
    return el('PartAnimatedImage', { x: m.x, y: m.y, width: m.w, height: m.h }, [
      el('Thumbnail', { resource: still }),
      el('AnimationController', {
        play: triggers(l)
          .map((t) => (t === 'tap' ? 'TAP' : 'ON_VISIBLE'))
          .join(' '),
        delayPlay: l.delay || undefined,
        repeat: forever ? 'TRUE' : undefined,
        delayRepeat: (forever && l.pause) || undefined,
        beforePlaying: option(beforeState(l)),
        afterPlaying: option(l.after ?? 'last'),
      }),
      el(
        'SequenceImages',
        { frameRate: l.fps, loopCount: forever || (l.loops ?? 1) === 1 ? undefined : l.loops },
        frames.map((file) => el('Image', { resource: file })),
      ),
    ]);
  };
  const group = (name: string, layers: Layer[], attrs = {}, head: XmlElement[] = []) =>
    el('Group', { name: name || `g${++groupNo}`, ...full, ...attrs }, [head, layers.map(layer)]);

  const analog = ![...allLayers([...face.active, ...face.ambient])].some((l) => l.type === 'digits');
  const ambientAlpha = (value: number) => el('Variant', { mode: 'AMBIENT', target: 'alpha', value });
  const complication = ({ slotId, name, box: [x, y, width, height], color }: ShortTextSlot) => {
    const bounds = { x: 0, y: 0, width, height };
    const label = (field: 'TEXT' | 'TITLE', top: number, h: number, ink: string) => {
      // Lower rows sit near the curved bezel. Inset the caption without shrinking the mask.
      const inset = field === 'TITLE' ? Math.round(width / 8) : 0;
      const textWidth = width - 2 * inset;
      const size = Math.max(1, Math.floor(Math.min(textWidth / 4.2, h * 0.76)));
      const template = inline('Template', {}, ['%s', el('Parameter', { expression: `[COMPLICATION.${field}]` })]);
      return el(
        'PartText',
        { x: inset, y: top, width: textWidth, height: h },
        el(
          'Text',
          { align: 'CENTER', maxLines: 1, ellipsis: 'TRUE' },
          inline('Font', { family: 'SYNC_TO_DEVICE', size, color: ink, weight: 'BOLD' }, template),
        ),
      );
    };
    const titleHeight = height >= 80 ? Math.round(height * 0.36) : 0;
    // Keep the watch's own reading visible when the wearer clears a provider.
    return el(
      'ComplicationSlot',
      {
        x,
        y,
        width,
        height,
        slotId,
        displayName: str(`slot_${slotId}`, name),
        supportedTypes: 'SHORT_TEXT',
        isCustomizable: 'TRUE',
        alpha: 255,
      },
      [
        ambientAlpha(0),
        el('DefaultProviderPolicy', { defaultSystemProvider: 'EMPTY', defaultSystemProviderType: 'EMPTY' }),
        el('BoundingBox', bounds),
        el('Complication', { type: 'SHORT_TEXT' }, [
          el('PartDraw', bounds, el('Rectangle', bounds, el('Fill', { color: '#ff000000' }))),
          label('TEXT', 0, height - titleHeight, titleHeight ? '#ffffff' : color),
          titleHeight && label('TITLE', height - titleHeight, titleHeight, color),
        ]),
      ],
    );
  };
  const watchFace = el('WatchFace', { width: S, height: S, clipShape: 'CIRCLE' }, [
    el('Metadata', { key: 'CLOCK_TYPE', value: analog ? 'ANALOG' : 'DIGITAL' }),
    el('Metadata', { key: 'PREVIEW_TIME', value: face.preview.slice(11, 19) }),
    face.options?.length &&
      el(
        'UserConfigurations',
        {},
        face.options.map((o) =>
          el(
            'ListConfiguration',
            { id: o.id, displayName: str(`opt_${o.id}`, o.name), defaultValue: o.default },
            o.choices.map((ch) => el('ListOption', { id: ch.id, displayName: str(`opt_${o.id}_${ch.id}`, ch.name) })),
          ),
        ),
      ),
    Object.keys(meta.fonts).length > 0 &&
      el(
        'BitmapFonts',
        {},
        Object.entries(meta.fonts).map(([name, f]) =>
          el(
            'BitmapFont',
            { name },
            Object.entries(f.glyphs).map(([ch, file]) =>
              el('Character', { name: ch, resource: file, width: f.w, height: f.h }),
            ),
          ),
        ),
      ),
    el('Scene', { backgroundColor: '#ff000000' }, [
      group('active', face.active, { alpha: 255 }, [ambientAlpha(0)]),
      group('ambient', face.ambient, { alpha: 0 }, [ambientAlpha(255)]),
      (face.complications ?? []).map(complication),
    ]),
  ]);

  str('watch_face_name', face.name);
  const values = (lang: string) =>
    xmlDocument(
      el(
        'resources',
        {},
        // Android string resources need apostrophes escaped with a backslash.
        [...strings].map(([key, text]) => el('string', { name: key }, (text[lang] ?? text.en).replace(/'/g, "\\'"))),
      ),
    );
  const manifest = el(
    'manifest',
    { 'xmlns:android': 'http://schemas.android.com/apk/res/android', package: androidPackage(config.appId, face) },
    [
      el('uses-feature', { 'android:name': 'android.hardware.type.watch' }),
      el(
        'application',
        { 'android:label': '@string/watch_face_name', 'android:icon': '@drawable/icon', 'android:hasCode': 'false' },
        [
          el('meta-data', { 'android:name': 'com.google.android.wearable.standalone', 'android:value': 'true' }),
          el('property', { 'android:name': 'com.google.wear.watchface.format.version', 'android:value': face.wff }),
        ],
      ),
    ],
  );
  // The launcher shows the middle 72 of an adaptive icon's 108 units as a circle, so the round preview fills it.
  const icon = el('adaptive-icon', { 'xmlns:android': 'http://schemas.android.com/apk/res/android' }, [
    el('background', { 'android:drawable': '@android:color/black' }),
    el('foreground', {}, el('inset', { 'android:drawable': '@drawable/preview', 'android:inset': '16.67%' })),
  ]);
  const info = el('WatchFaceInfo', {}, [
    el('Preview', { value: '@drawable/preview' }),
    el('MultipleInstancesAllowed', { value: 'true' }),
    el('Editable', { value: face.options?.length || face.complications?.length ? 'true' : 'false' }),
  ]);

  const translations = new Set([...strings.values()].flatMap((text) => Object.keys(text)).filter((l) => l !== 'en'));
  const files: Record<string, string> = {
    'AndroidManifest.xml': xmlDocument(manifest),
    'res/raw/watchface.xml': xmlDocument(watchFace),
    'res/xml/watch_face_info.xml': xmlDocument(info),
    'res/drawable/icon.xml': xmlDocument(icon),
    'res/values/strings.xml': values('en'),
  };
  for (const lang of [...translations].sort()) files[`res/values-${lang}/strings.xml`] = values(lang);
  return { watchFace, files };
}
