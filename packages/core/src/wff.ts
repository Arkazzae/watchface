// Face document and bake results to Watch Face Format files. Shared by the CLI and the studio.

import { allLayers, type BakeMeta, type FaceDocument, type Layer, type Localized } from './document.ts';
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

/** Names of art and bitmap fonts the face uses that baking did not produce. */
export function missingArtwork(face: FaceDocument, meta: BakeMeta): string[] {
  const missing = new Set<string>();
  for (const l of allLayers([...face.active, ...face.ambient])) {
    if ((l.type === 'image' || l.type === 'hand') && !meta.art[l.art]) missing.add(`art "${l.art}"`);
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
        const shift = (l.shift ?? []).map((v, i) =>
          el('Transform', { target: i ? 'y' : 'x', value: `${i ? m.y : m.x} + (${v})` }),
        );
        return el('PartImage', { x: m.x, y: m.y, width: m.w, height: m.h }, [shift, el('Image', { resource: m.file })]);
      }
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
  const group = (name: string, layers: Layer[], attrs = {}, head: XmlElement[] = []) =>
    el('Group', { name: name || `g${++groupNo}`, ...full, ...attrs }, [head, layers.map(layer)]);

  const analog = ![...allLayers([...face.active, ...face.ambient])].some((l) => l.type === 'digits');
  const ambientAlpha = (value: number) => el('Variant', { mode: 'AMBIENT', target: 'alpha', value });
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
    el('Editable', { value: face.options?.length ? 'true' : 'false' }),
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
