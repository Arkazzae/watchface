import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { faceDescriptions } from '../lib/changelog.ts';
import { formatSize } from '../lib/format.ts';
import { decodePng } from '../scripts/png.ts';

describe('face descriptions', () => {
  it('come from the changelog line that introduced each face', () => {
    const d = faceDescriptions(readFileSync(join(import.meta.dirname, '../../../CHANGELOG.md'), 'utf8'));
    expect(d.get('Cathode')).toMatch(/^Four amber tubes/);
    expect(d.size).toBeGreaterThanOrEqual(6);
  });
});

describe('formatSize', () => {
  it('reads like a file manager', () => {
    expect(formatSize(380_400)).toBe('380 kB');
    expect(formatSize(4_216_000)).toBe('4.2 MB');
  });
});

describe('decodePng', () => {
  it('undoes every row filter', () => {
    // 2x2 RGB: rows filtered with Sub and Paeth.
    const raw = Uint8Array.from([1, 10, 20, 30, 5, 5, 5, 4, 1, 1, 1, 2, 2, 2]);
    const chunk = (type: string, body: Uint8Array) => {
      const out = Buffer.alloc(12 + body.length);
      out.writeUInt32BE(body.length, 0);
      out.write(type, 4, 'latin1');
      Buffer.from(body).copy(out, 8);
      return out;
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(2, 0);
    ihdr.writeUInt32BE(2, 4);
    ihdr.set([8, 2, 0, 0, 0], 8);
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', deflateSync(raw)),
      chunk('IEND', new Uint8Array()),
    ]);
    const { width, data } = decodePng(png);
    expect(width).toBe(2);
    expect([...data]).toEqual([10, 20, 30, 255, 15, 25, 35, 255, 11, 21, 31, 255, 17, 27, 37, 255]);
  });
});
