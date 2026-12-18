import { childElements, descendants, type XmlElement } from './xml.ts';

export interface ImageSize {
  width: number;
  height: number;
  frames?: number;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Width and height from a PNG header. */
export function pngSize(bytes: Uint8Array): ImageSize {
  if (bytes.length < 24 || PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) throw new Error('not a PNG file');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Read the animation canvas and count top-level frames, including RIFF padding between chunks. */
export function animatedWebpSize(bytes: Uint8Array): ImageSize {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (i: number) => String.fromCharCode(...bytes.subarray(i, i + 4));
  const word = (i: number) => view.getUint32(i, true);
  if (
    bytes.length < 30 ||
    tag(0) !== 'RIFF' ||
    word(4) + 8 !== bytes.length ||
    tag(8) !== 'WEBP' ||
    tag(12) !== 'VP8X' ||
    word(16) !== 10 ||
    !(view.getUint8(20) & 2)
  ) {
    throw new Error('not an animated WebP file');
  }
  const dimension = (i: number) => 1 + view.getUint16(i, true) + 65536 * view.getUint8(i + 2);
  let frames = 0;
  for (let i = 30; i < bytes.length; ) {
    if (i + 8 > bytes.length) throw new Error('truncated WebP header');
    const size = word(i + 4);
    if (tag(i) === 'ANMF') {
      if (size < 16) throw new Error('invalid WebP frame');
      frames++;
    }
    i += 8 + size + (size % 2);
    if (i > bytes.length) throw new Error('truncated WebP chunk');
  }
  if (frames < 2) throw new Error('expected multiple WebP frames');
  return { width: dimension(24), height: dimension(27), frames };
}

/** Decoded bitmap limits for a WFF face, in megabytes. */
export const MEMORY_LIMITS = { active: 100, ambient: 10 } as const;

export interface ResourceReport {
  errors: string[];
  /** Decoded size of the bitmaps each top-level Scene group uses, in MB (10^6 bytes). */
  memory: Record<string, number>;
}

/**
 * Our own estimate, not Google's: bitmaps decode at 4 bytes per pixel. Each animated part decodes
 * its own frames, as measured on an emulator, even files another part also uses; other images
 * count once per group.
 */
export function checkResources(face: XmlElement, images: Readonly<Record<string, ImageSize>>): ResourceReport {
  const errors: string[] = [];
  const fonts = new Map<string, string[]>();
  for (const node of descendants(face)) {
    if (node.name === 'BitmapFont' && typeof node.attrs.name === 'string') {
      fonts.set(
        node.attrs.name,
        childElements(node).map((c) => String(c.attrs.resource)),
      );
    }
  }
  const resources = (node: XmlElement, skipAnimated = false) => {
    const out = new Set<string>();
    for (const n of descendants(node, skipAnimated ? 'PartAnimatedImage' : undefined)) {
      if (['Image', 'AnimatedImage', 'Thumbnail'].includes(n.name) && typeof n.attrs.resource === 'string') {
        out.add(n.attrs.resource);
      }
      if (n.name === 'BitmapFont' && n.attrs.family !== undefined) {
        for (const r of fonts.get(String(n.attrs.family)) ?? []) out.add(r);
      }
    }
    return out;
  };
  const scene = childElements(face).find((n) => n.name === 'Scene');
  if (!scene) return { errors: ['no <Scene> element'], memory: {} };
  const webps = new Set([...descendants(scene)].filter((n) => n.name === 'AnimatedImage').map((n) => n.attrs.resource));
  for (const r of [...resources(scene)].sort())
    if (!images[r]) errors.push(`missing image ${r}.${webps.has(r) ? 'webp' : 'png'}`);

  const memory: Record<string, number> = {};
  for (const group of childElements(scene)) {
    if (group.name !== 'Group' || typeof group.attrs.name !== 'string') continue;
    let bytes = 0;
    const count = (set: Set<string>) => {
      for (const r of set) {
        const size = images[r];
        if (size) bytes += size.width * size.height * 4 * (size.frames ?? 1);
      }
    };
    count(resources(group, true));
    for (const part of descendants(group)) if (part.name === 'PartAnimatedImage') count(resources(part));
    memory[group.attrs.name] = bytes / 1e6;
  }
  for (const [group, limit] of Object.entries(MEMORY_LIMITS)) {
    const used = memory[group] ?? 0;
    if (used > limit) errors.push(`${group}: ${used.toFixed(1)} MB of bitmaps, the limit is ${limit} MB`);
  }
  return { errors, memory };
}
