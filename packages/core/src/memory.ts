import { childElements, descendants, type XmlElement } from './xml.ts';

export interface ImageSize {
  width: number;
  height: number;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Width and height from a PNG header. */
export function pngSize(bytes: Uint8Array): ImageSize {
  if (bytes.length < 24 || PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) throw new Error('not a PNG file');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Decoded bitmap limits for a WFF face, in megabytes. */
export const MEMORY_LIMITS = { active: 100, ambient: 10 } as const;

export interface ResourceReport {
  errors: string[];
  /** Decoded size of the bitmaps each top-level Scene group uses, in MB (10^6 bytes). */
  memory: Record<string, number>;
}

/**
 * Our own estimate, not Google's: every referenced bitmap counts once per group,
 * decoded at 4 bytes per pixel.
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
  const resources = (node: XmlElement) => {
    const out = new Set<string>();
    for (const n of descendants(node)) {
      if (n.name === 'Image' && typeof n.attrs.resource === 'string') out.add(n.attrs.resource);
      if (n.name === 'BitmapFont' && n.attrs.family !== undefined) {
        for (const r of fonts.get(String(n.attrs.family)) ?? []) out.add(r);
      }
    }
    return out;
  };
  const scene = childElements(face).find((n) => n.name === 'Scene');
  if (!scene) return { errors: ['no <Scene> element'], memory: {} };
  for (const r of [...resources(scene)].sort()) if (!images[r]) errors.push(`missing image ${r}.png`);

  const memory: Record<string, number> = {};
  for (const group of childElements(scene)) {
    if (group.name !== 'Group' || typeof group.attrs.name !== 'string') continue;
    let bytes = 0;
    for (const r of resources(group)) {
      const size = images[r];
      if (size) bytes += size.width * size.height * 4;
    }
    memory[group.attrs.name] = bytes / 1e6;
  }
  for (const [group, limit] of Object.entries(MEMORY_LIMITS)) {
    const used = memory[group] ?? 0;
    if (used > limit) errors.push(`${group}: ${used.toFixed(1)} MB of bitmaps, the limit is ${limit} MB`);
  }
  return { errors, memory };
}
