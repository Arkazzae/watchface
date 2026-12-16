// Face document and bake results to Watch Face Format files. Shared by the CLI and the studio.

import { allLayers, type BakeMeta, type FaceDocument, type Layer, type Localized } from './document.ts';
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
    if (l.type === 'digits' && !meta.fonts[l.font]) missing.add(`bitmap font "${l.font}"`);
  }
  return [...missing];
}

/** TrueType fonts the face uses for text, to copy into res/font. */
export function textFonts(face: FaceDocument): string[] {
  const fonts = new Set<string>();
  for (const l of allLayers([...face.active, ...face.ambient])) if (l.type === 'text') fonts.add(l.font);
  return [...fonts];
}

export interface WffOutput {
  /** Path inside the Android project to file contents. */
  files: Record<string, string>;
  watchFace: XmlElement;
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
        return el('PartImage', { x: m.x, y: m.y, width: m.w, height: m.h }, el('Image', { resource: m.file }));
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
        let body = inline('Template', {}, [l.template, ...l.values.map((v) => el('Parameter', { expression: v }))]);
        if (l.upper) body = inline('Upper', {}, body);
        return el(
          'PartText',
          { x, y, width, height },
          el(
            'Text',
            { align: 'CENTER', maxLines: 1 },
            inline('Font', { family: l.font, size: l.size, color: l.color, letterSpacing: l.spacing }, body),
          ),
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

  const ambientAlpha = (value: number) => el('Variant', { mode: 'AMBIENT', target: 'alpha', value });
  const watchFace = el('WatchFace', { width: S, height: S, clipShape: 'CIRCLE' }, [
    el('Metadata', { key: 'CLOCK_TYPE', value: 'DIGITAL' }),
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
      el('application', { 'android:label': '@string/watch_face_name', 'android:hasCode': 'false' }, [
        el('meta-data', { 'android:name': 'com.google.android.wearable.standalone', 'android:value': 'true' }),
        el('property', { 'android:name': 'com.google.wear.watchface.format.version', 'android:value': face.wff }),
      ]),
    ],
  );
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
    'res/values/strings.xml': values('en'),
  };
  for (const lang of [...translations].sort()) files[`res/values-${lang}/strings.xml`] = values(lang);
  return { watchFace, files };
}
