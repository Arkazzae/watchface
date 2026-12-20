import { describe, expect, it } from 'vitest';
import type { ArtPlacement, BakeMeta, FaceDocument } from '../src/document.ts';
import { checkResources } from '../src/memory.ts';
import { checkStructure } from '../src/schema.ts';
import { androidPackage, missingArtwork, textFonts, wffFiles } from '../src/wff.ts';
import { el, parseXml } from '../src/xml.ts';

const face: FaceDocument = {
  id: 'mini',
  version: 3,
  name: { en: "Rock 'n' Roll", pl: 'Mała & zgrabna' },
  category: 'classic',
  wff: 4,
  size: 450,
  preview: '2033-03-21T10:08:00',
  options: [
    {
      id: 'look',
      name: { en: 'Look' },
      default: 'plain',
      choices: [
        { id: 'plain', name: { en: 'Plain' } },
        { id: 'busy', name: { en: 'Busy', pl: 'Pełny' } },
      ],
    },
  ],
  active: [
    { type: 'image', art: 'dial' },
    { type: 'digits', font: 'big', y: 200, slots: [['hh_10', 100]] },
    {
      type: 'choice',
      option: 'look',
      cases: {
        plain: [],
        busy: [
          { type: 'hand', art: 'needle', pivot: [225, 300], angle: '[SECOND] * 6' },
          {
            type: 'text',
            box: [10, 20, 30, 40],
            size: 20,
            color: '#ffffff',
            font: 'sans',
            spacing: 0.1,
            upper: true,
            template: '%s <%%>',
            values: ['[STEP_COUNT] > 0 ? [STEP_COUNT] : "--"'],
          },
        ],
      },
    },
  ],
  ambient: [{ type: 'image', art: 'dot' }],
};
const meta: BakeMeta = {
  art: {
    dial: { file: 'art_dial', x: 0, y: 0, w: 450, h: 450 },
    needle: { file: 'art_needle', x: 220, y: 100, w: 10, h: 150 },
    dot: { file: 'art_dot', x: 220, y: 220, w: 10, h: 10 },
  },
  fonts: { big: { w: 60, h: 80, glyphs: { '0': 'big_30', '1': 'big_31' } } },
};
const out = wffFiles(face, meta, { appId: 'org.example' });

describe('wffFiles', () => {
  it('exports localized, initially empty short-text slots over the active readings', () => {
    const { files } = wffFiles(
      {
        ...face,
        options: [],
        active: face.active.slice(0, 1),
        complications: [
          { slotId: 1, box: [105, 80, 120, 48], name: { en: 'Top', pl: 'Góra' }, color: '#ffee33' },
          { slotId: 2, box: [140, 320, 145, 90], name: { en: 'Bottom' }, color: '#ffee33' },
        ],
      },
      meta,
      { appId: 'org.example' },
    );
    const xml = files['res/raw/watchface.xml'] as string;
    expect(checkStructure(parseXml(xml))).toEqual([]);
    expect(xml).toContain(
      '<ComplicationSlot x="105" y="80" width="120" height="48" slotId="1" displayName="slot_1" supportedTypes="SHORT_TEXT"',
    );
    expect(xml).toContain('<BoundingBox x="0" y="0" width="120" height="48"/>');
    expect(xml).toContain('<PartText x="18" y="58" width="109" height="32">');
    expect(xml).toContain('<DefaultProviderPolicy defaultSystemProvider="EMPTY" defaultSystemProviderType="EMPTY"/>');
    expect(xml.match(/\[COMPLICATION\.TEXT\]/g)).toHaveLength(2);
    expect(xml.match(/\[COMPLICATION\.TITLE\]/g)).toHaveLength(1);
    expect(xml.match(/<Variant mode="AMBIENT" target="alpha" value="0"\/>/g)).toHaveLength(3);
    expect(files['res/xml/watch_face_info.xml']).toContain('<Editable value="true"/>');
    expect(files['res/values/strings.xml']).toContain('<string name="slot_1">Top</string>');
    expect(files['res/values-pl/strings.xml']).toContain('<string name="slot_1">Góra</string>');
    expect(files['res/values-pl/strings.xml']).toContain('<string name="slot_2">Bottom</string>');
  });

  it('writes the watch face', () => {
    expect(out.files['res/raw/watchface.xml']).toBe(`<?xml version="1.0" encoding="utf-8"?>
<WatchFace width="450" height="450" clipShape="CIRCLE">
 <Metadata key="CLOCK_TYPE" value="DIGITAL"/>
 <Metadata key="PREVIEW_TIME" value="10:08:00"/>
 <UserConfigurations>
  <ListConfiguration id="look" displayName="opt_look" defaultValue="plain">
   <ListOption id="plain" displayName="opt_look_plain"/>
   <ListOption id="busy" displayName="opt_look_busy"/>
  </ListConfiguration>
 </UserConfigurations>
 <BitmapFonts>
  <BitmapFont name="big">
   <Character name="0" resource="big_30" width="60" height="80"/>
   <Character name="1" resource="big_31" width="60" height="80"/>
  </BitmapFont>
 </BitmapFonts>
 <Scene backgroundColor="#ff000000">
  <Group name="active" x="0" y="0" width="450" height="450" alpha="255">
   <Variant mode="AMBIENT" target="alpha" value="0"/>
   <PartImage x="0" y="0" width="450" height="450">
    <Image resource="art_dial"/>
   </PartImage>
   <DigitalClock x="0" y="0" width="450" height="450">
    <TimeText format="hh_10" hourFormat="SYNC_TO_DEVICE" align="CENTER" x="70" y="160" width="60" height="80">
     <BitmapFont family="big" size="80"/>
    </TimeText>
   </DigitalClock>
   <ListConfiguration id="look">
    <ListOption id="plain">
     <Group name="look_plain" x="0" y="0" width="450" height="450"/>
    </ListOption>
    <ListOption id="busy">
     <Group name="look_busy" x="0" y="0" width="450" height="450">
      <PartImage x="220" y="100" width="10" height="150" pivotX="0.5" pivotY="1.33333">
       <Transform target="angle" value="[SECOND] * 6"/>
       <Image resource="art_needle"/>
      </PartImage>
      <PartText x="10" y="20" width="30" height="40">
       <Text align="CENTER" maxLines="1">
        <Font family="sans" size="20" color="#ffffff" letterSpacing="0.1"><Upper><Template>%s &lt;%%&gt;<Parameter expression="[STEP_COUNT] &gt; 0 ? [STEP_COUNT] : &quot;--&quot;"/></Template></Upper></Font>
       </Text>
      </PartText>
     </Group>
    </ListOption>
   </ListConfiguration>
  </Group>
  <Group name="ambient" x="0" y="0" width="450" height="450" alpha="0">
   <Variant mode="AMBIENT" target="alpha" value="255"/>
   <PartImage x="220" y="220" width="10" height="10">
    <Image resource="art_dot"/>
   </PartImage>
  </Group>
 </Scene>
</WatchFace>
`);
  });

  it('passes the structural check', () => {
    expect(checkStructure(parseXml(out.files['res/raw/watchface.xml'] as string))).toEqual([]);
  });

  it('writes strings per language, escaped, falling back to English', () => {
    expect(out.files['res/values/strings.xml']).toContain(`<string name="watch_face_name">Rock \\'n\\' Roll</string>`);
    expect(out.files['res/values-pl/strings.xml']).toContain(
      '<string name="watch_face_name">Mała &amp; zgrabna</string>',
    );
    expect(out.files['res/values-pl/strings.xml']).toContain('<string name="opt_look_plain">Plain</string>');
    expect(out.files['res/values-pl/strings.xml']).toContain('<string name="opt_look_busy">Pełny</string>');
  });

  it('names the package for Watch Face Push, gives it the round preview as icon and marks the face editable', () => {
    expect(androidPackage('org.example', face)).toBe('org.example.watchfacepush.mini');
    expect(out.files['AndroidManifest.xml']).toContain('package="org.example.watchfacepush.mini"');
    expect(out.files['AndroidManifest.xml']).toContain('android:icon="@drawable/icon"');
    expect(out.files['res/drawable/icon.xml']).toBe(`<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
 <background android:drawable="@android:color/black"/>
 <foreground>
  <inset android:drawable="@drawable/preview" android:inset="16.67%"/>
 </foreground>
</adaptive-icon>
`);
    expect(out.files['res/xml/watch_face_info.xml']).toContain('<Editable value="true"/>');
  });

  it('lists text fonts and artwork that baking did not produce', () => {
    expect(textFonts(face)).toEqual(['sans']);
    expect(missingArtwork(face, { art: { dial: meta.art.dial as never }, fonts: {} })).toEqual([
      'bitmap font "big"',
      'art "needle"',
      'art "dot"',
    ]);
  });
});

describe('checkStructure', () => {
  const face = () => parseXml(out.files['res/raw/watchface.xml'] as string);

  it('rejects unknown elements and attributes, bad values and missing attributes', () => {
    const tree = face();
    const scene = tree.children.find((c) => typeof c !== 'string' && c.name === 'Scene');
    if (!scene || typeof scene === 'string') throw new Error('no Scene');
    scene.children.push(
      el('Group', { name: 'extra', x: 0, y: 0, width: 1 }, [
        el('Sprite'),
        el('PartImage', { x: 0, y: 0, width: 1, height: 1, glow: 1 }),
      ]),
    );
    tree.attrs.clipShape = 'STAR';
    expect(checkStructure(tree)).toEqual([
      'WatchFace: clipShape="STAR" is not one of NONE, CIRCLE, RECTANGLE',
      'WatchFace/Scene[4]/Group[2]: missing attribute height',
      'WatchFace/Scene[4]/Group[2]: <Sprite> is not allowed here',
      'WatchFace/Scene[4]/Group[2]/PartImage[1]: unknown attribute glow',
      'WatchFace/Scene[4]/Group[2]/PartImage[1]: needs a child <Image> or <Images> or <Photos>',
    ]);
  });

  it('rejects an element without a child it needs', () => {
    const tree = face();
    tree.children.splice(1, 0, el('BitmapFonts'));
    expect(checkStructure(tree)).toEqual(['WatchFace/BitmapFonts[0]: needs a child <BitmapFont>']);
  });

  it('rejects the wrong root', () => {
    expect(checkStructure(el('Face'))).toEqual(['the root element must be <WatchFace>, got <Face>']);
  });
});

describe('checkResources', () => {
  const tree = parseXml(out.files['res/raw/watchface.xml'] as string);
  const size = (width: number, height: number) => ({ width, height });

  it('estimates decoded bitmap memory per group and reports missing images', () => {
    const report = checkResources(tree, { art_dial: size(450, 450), big_30: size(60, 80), art_dot: size(10, 10) });
    expect(report.errors).toEqual(['missing image art_needle.png', 'missing image big_31.png']);
    expect(report.memory.active).toBeCloseTo(0.8292, 10);
    expect(report.memory.ambient).toBeCloseTo(0.0004, 10);
  });

  it('reports a group over its limit', () => {
    const images = {
      art_dial: size(450, 450),
      art_needle: size(10, 150),
      big_30: size(1, 1),
      big_31: size(1, 1),
      art_dot: size(2000, 2000),
    };
    expect(checkResources(tree, images).errors).toEqual(['ambient: 16.0 MB of bitmaps, the limit is 10 MB']);
  });
});

describe('drawn and moving layers', () => {
  const analog: FaceDocument = {
    ...face,
    options: [],
    active: [
      { type: 'image', art: 'dot', shift: ['sin(rad([SECOND] * 6)) * 9', '-4'] },
      {
        type: 'arc',
        center: [225, 225],
        radius: 47,
        thickness: 3.3,
        color: '#fc7b3b',
        start: '-120',
        end: '-120 + 2.4 * [BATTERY_PERCENT]',
      },
      { type: 'rect', box: [200, 300, 52, 4], color: '#efefef', width: '0.52 * [BATTERY_PERCENT]' },
      {
        type: 'text',
        box: [100, 50, 250, 20],
        size: 20,
        font: 'big',
        bitmap: true,
        template: '%d-%s',
        values: ['[YEAR]', '[MONTH_Z]'],
      },
    ],
    ambient: [],
  };
  const xml = wffFiles(analog, meta, { appId: 'org.example' }).files['res/raw/watchface.xml'] as string;

  it('marks a face without digits as analog', () => {
    expect(xml).toContain('<Metadata key="CLOCK_TYPE" value="ANALOG"/>');
  });

  it('moves images, draws arcs and bars, and sets text in a bitmap font', () => {
    expect(xml).toContain(`<PartImage x="220" y="220" width="10" height="10">
    <Transform target="x" value="220 + (sin(rad([SECOND] * 6)) * 9)"/>
    <Transform target="y" value="220 + (-4)"/>
    <Image resource="art_dot"/>
   </PartImage>`);
    expect(xml).toContain(`<PartDraw x="0" y="0" width="450" height="450">
    <Arc centerX="225" centerY="225" width="94" height="94" startAngle="-120" endAngle="-120">
     <Stroke color="#fc7b3b" thickness="3.3" cap="BUTT"/>
     <Transform target="endAngle" value="-120 + 2.4 * [BATTERY_PERCENT]"/>
    </Arc>
   </PartDraw>`);
    expect(xml).toContain(`<Rectangle x="200" y="300" width="52" height="4">
     <Fill color="#efefef"/>
     <Transform target="width" value="0.52 * [BATTERY_PERCENT]"/>
    </Rectangle>`);
    expect(xml).toContain(
      '<BitmapFont family="big" size="20"><Template>%d-%s<Parameter expression="[YEAR]"/><Parameter expression="[MONTH_Z]"/></Template></BitmapFont>',
    );
    expect(checkStructure(parseXml(xml))).toEqual([]);
  });

  it('starts an arc empty when one of its ends follows data', () => {
    const gauge: FaceDocument = {
      ...analog,
      active: [
        {
          type: 'arc',
          center: [240, 240],
          radius: 100,
          thickness: 40,
          color: '#ffffff',
          start: '270 - 1.8 * [STEP_PERCENT]',
          end: '270',
        },
      ],
    };
    const text = wffFiles(gauge, meta, { appId: 'org.example' }).files['res/raw/watchface.xml'] as string;
    expect(text).toContain('startAngle="270" endAngle="270"');
    expect(text).toContain('<Transform target="startAngle" value="270 - 1.8 * [STEP_PERCENT]"/>');
  });

  it('leaves out bitmap fonts when there are none and writes fixed text without a template', () => {
    const plain: FaceDocument = {
      ...analog,
      active: [
        {
          type: 'text',
          box: [100, 50, 250, 20],
          size: 20,
          color: '#ffffff',
          font: 'sans',
          template: '50%%',
          values: [],
        },
      ],
    };
    const text = wffFiles(plain, { art: {}, fonts: {} }, { appId: 'org.example' }).files[
      'res/raw/watchface.xml'
    ] as string;
    expect(text).not.toContain('BitmapFonts');
    expect(text).toContain('<Font family="sans" size="20" color="#ffffff">50%</Font>');
    expect(checkStructure(parseXml(text))).toEqual([]);
  });

  it('counts bitmap text as artwork, not as a font file', () => {
    expect(textFonts(analog)).toEqual([]);
    expect(missingArtwork(analog, { art: meta.art, fonts: {} })).toEqual(['bitmap font "big"']);
  });
});

describe('animation and data-chosen layers', () => {
  const frames = (name: string, n: number) => Array.from({ length: n }, (_, i) => `art_${name}_${i}`);
  const animMeta: BakeMeta = {
    art: {
      ...meta.art,
      run: { file: 'art_run_0', x: 100, y: 200, w: 60, h: 50, frames: ['art_run_0', 'art_run_1', 'art_run_0'] },
      tick: { file: 'art_tick_0', x: 10, y: 10, w: 8, h: 8, frames: frames('tick', 3) },
    },
    fonts: {},
  };
  const animated: FaceDocument = {
    ...face,
    options: [],
    active: [
      {
        type: 'when',
        cases: [
          { if: '[STEP_COUNT] >= [STEP_GOAL]', layers: [{ type: 'sequence', art: 'run', fps: 12 }] },
          { if: '[BATTERY_PERCENT] < 15', layers: [] },
        ],
        else: [
          {
            type: 'sequence',
            art: 'run',
            fps: 8,
            play: ['visible', 'tap'],
            delay: 1.5,
            loops: 'forever',
            pause: 2,
            after: 'hide',
            still: 1,
          },
        ],
      },
      { type: 'sequence', art: 'run', fps: 15, play: 'tap', loops: 3, before: 'hide', after: 'first' },
      { type: 'image', art: 'tick', frame: '[SECOND] % 3' },
    ],
    ambient: [],
  };
  const xml = wffFiles(animated, animMeta, { appId: 'org.example' }).files['res/raw/watchface.xml'] as string;

  it('writes a when layer as a Condition with a group per case', () => {
    expect(xml).toContain(`<Condition>
    <Expressions>
     <Expression name="c0">[STEP_COUNT] &gt;= [STEP_GOAL]</Expression>
     <Expression name="c1">[BATTERY_PERCENT] &lt; 15</Expression>
    </Expressions>
    <Compare expression="c0">
     <Group name="g1" x="0" y="0" width="450" height="450">`);
    expect(xml).toContain(`<Compare expression="c1">
     <Group name="g2" x="0" y="0" width="450" height="450"/>
    </Compare>
    <Default>
     <Group name="g3" x="0" y="0" width="450" height="450">`);
  });

  it('writes sequences that rest on their still, with the still as thumbnail', () => {
    expect(xml).toContain(`<PartAnimatedImage x="100" y="200" width="60" height="50">
       <Thumbnail resource="art_run_0"/>
       <AnimationController play="ON_VISIBLE" beforePlaying="THUMBNAIL" afterPlaying="DO_NOTHING"/>
       <SequenceImages frameRate="12">
        <Image resource="art_run_0"/>
        <Image resource="art_run_1"/>
        <Image resource="art_run_0"/>
       </SequenceImages>
      </PartAnimatedImage>`);
    expect(xml).toContain(
      '<Thumbnail resource="art_run_1"/>\n       <AnimationController play="ON_VISIBLE TAP" delayPlay="1.5" repeat="TRUE" delayRepeat="2" beforePlaying="HIDE" afterPlaying="HIDE"/>\n       <SequenceImages frameRate="8">',
    );
    expect(xml).toContain(
      '<AnimationController play="TAP" beforePlaying="HIDE" afterPlaying="FIRST_FRAME"/>\n    <SequenceImages frameRate="15" loopCount="3">',
    );
  });

  it('picks a frame of an image by expression, frame 0 when no other matches', () => {
    expect(xml).toContain(`<Condition>
    <Expressions>
     <Expression name="f0">([SECOND] % 3) == 1</Expression>
     <Expression name="f1">([SECOND] % 3) == 2</Expression>
    </Expressions>
    <Compare expression="f0">
     <PartImage x="10" y="10" width="8" height="8">
      <Image resource="art_tick_1"/>
     </PartImage>
    </Compare>`);
    expect(xml).toContain(`<Default>
     <PartImage x="10" y="10" width="8" height="8">
      <Image resource="art_tick_0"/>`);
  });

  it('passes the structural check', () => {
    expect(checkStructure(parseXml(xml))).toEqual([]);
  });

  it('reports art without frames and a still past the last frame', () => {
    const broken: FaceDocument = {
      ...animated,
      active: [
        { type: 'sequence', art: 'dial', fps: 12 },
        { type: 'sequence', art: 'run', fps: 12, still: 3 },
      ],
    };
    expect(missingArtwork(broken, animMeta)).toEqual(['art "dial" with frames', 'frame 3 of art "run"']);
  });

  it('counts the frames of each animated part, once per part', () => {
    const tree = parseXml(xml);
    const size = { width: 100, height: 100 };
    const report = checkResources(tree, {
      art_run_0: size,
      art_run_1: size,
      ...Object.fromEntries(frames('tick', 3).map((f) => [f, size])),
    });
    // Three parts with two distinct files each, and three tick frames for the whole group.
    expect(report.memory.active).toBeCloseTo((3 * 2 + 3) * 0.04, 10);
  });
});

it('nests a when with sequences inside a choice and passes the structural check', () => {
  const nested: FaceDocument = {
    ...face,
    active: [
      {
        type: 'choice',
        option: 'look',
        cases: {
          plain: [],
          busy: [
            {
              type: 'when',
              cases: [
                { if: '[HEART_RATE] >= 100', layers: [{ type: 'sequence', art: 'dial', fps: 12, loops: 'forever' }] },
              ],
              else: [{ type: 'when', cases: [{ if: '[HOUR_0_23] < 6', layers: [{ type: 'image', art: 'dot' }] }] }],
            },
            { type: 'sequence', art: 'dial', fps: 15, play: 'tap', after: 'hide' },
          ],
        },
      },
    ],
  };
  const dialMeta: BakeMeta = {
    ...meta,
    art: { ...meta.art, dial: { ...(meta.art.dial as ArtPlacement), frames: ['art_dial', 'art_dial_1'] } },
  };
  const text = wffFiles(nested, dialMeta, { appId: 'org.example' }).files['res/raw/watchface.xml'] as string;
  expect(text).toContain(
    '<ListOption id="busy">\n     <Group name="look_busy" x="0" y="0" width="450" height="450">\n      <Condition>',
  );
  expect(text).toContain('<AnimationController play="TAP" beforePlaying="HIDE" afterPlaying="HIDE"/>');
  expect(checkStructure(parseXml(text))).toEqual([]);
});
