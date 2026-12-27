// Bakes the site's live dials in headless Chrome, without the Android SDK. Faces whose inputs did
// not change since the last bake are skipped.

import { type ChildProcess, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { type FaceDocument, validateFace } from '@watchface/core';
import { createServer, type Plugin } from 'vite';
import { chromePath, ROOT } from '../../../packages/cli/src/paths.ts';
import { BAKE_API, BAKE_PAGE, type BakedFace, type BakeJob, type BakeOutput } from '../lib/bake-job.ts';

export const BAKE_DIR = join(ROOT, 'apps/web/.bake');
const TIMEOUT_MS = 600_000;

function files(dir: string): string[] {
  if (!existsSync(dir)) return [];
  if (statSync(dir).isFile()) return [dir];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.name === 'node_modules' ? [] : files(join(dir, e.name)),
  );
}

/** Everything that changes what a face bakes to. */
function stamp(id: string): string {
  const inputs = [
    `faces/${id}`,
    'faces/shared',
    'packages/core/src',
    'packages/render/src',
    'fonts',
    'apps/web/bake',
    'apps/web/lib/bake-job.ts',
    'apps/web/lib/catalog.ts',
  ].flatMap((d) => files(join(ROOT, d)));
  const hash = createHash('sha256');
  for (const f of inputs.sort()) hash.update(relative(ROOT, f)).update('\0').update(readFileSync(f));
  return hash.digest('hex');
}

export function loadFaces(): FaceDocument[] {
  return readdirSync(join(ROOT, 'faces'), { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(ROOT, 'faces', e.name, 'face.json')))
    .map((e) => {
      const r = validateFace(JSON.parse(readFileSync(join(ROOT, 'faces', e.name, 'face.json'), 'utf8')));
      if (!r.ok) throw new Error(`faces/${e.name}/face.json is not valid:\n  ${r.errors.join('\n  ')}`);
      return r.face;
    })
    .sort((a, b) => a.name.en.localeCompare(b.name.en));
}

const readBody = (req: IncomingMessage) =>
  new Promise<Buffer>((resolve, reject) => {
    const parts: Buffer[] = [];
    req.on('data', (d: Buffer) => parts.push(d));
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });

async function runChrome(job: BakeJob): Promise<BakeOutput> {
  let settle!: { resolve: (r: BakeOutput) => void; reject: (e: Error) => void };
  const done = new Promise<BakeOutput>((resolve, reject) => {
    settle = { resolve, reject };
  });
  const api: Plugin = {
    name: 'watchface-web-bake',
    configureServer(server) {
      server.middlewares.use(BAKE_API, (req: IncomingMessage, res: ServerResponse) => {
        const path = req.url ?? '';
        if (req.method === 'GET' && path === '/job') {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(job));
          return;
        }
        readBody(req).then((body) => {
          const file = /^\/file\/([a-z0-9_]+)\/([a-z0-9_.-]+\.png)$/.exec(path);
          if (file) {
            const dir = join(BAKE_DIR, file[1] as string);
            mkdirSync(dir, { recursive: true });
            writeFileSync(join(dir, file[2] as string), body);
          } else if (path === '/result') settle.resolve(JSON.parse(String(body)) as BakeOutput);
          else if (path === '/error') settle.reject(new Error(`in the page: ${String(body)}`));
          else res.statusCode = 404;
          res.end();
        }, settle.reject);
      });
    },
  };
  const server = await createServer({
    configFile: false,
    root: ROOT,
    logLevel: 'warn',
    clearScreen: false,
    plugins: [api],
    server: {
      host: '127.0.0.1',
      port: 0,
      hmr: false,
      watch: null,
      fs: { allow: [ROOT], deny: ['**/.keys/**', '.env', '.env.*', '*.{crt,pem,p12,jks}', '**/.git/**'] },
    },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  const profile = mkdtempSync(join(tmpdir(), 'watchface-web-chrome-'));
  let chrome: ChildProcess | undefined;
  const timer = setTimeout(
    () => settle.reject(new Error(`Chrome did not finish in ${TIMEOUT_MS / 1000} s`)),
    TIMEOUT_MS,
  );
  try {
    await server.listen();
    const base = server.resolvedUrls?.local[0];
    if (!base) throw new Error('Vite did not report a URL');
    const args = [
      '--headless=new',
      '--no-first-run',
      '--force-color-profile=srgb',
      `--user-data-dir=${profile}`,
      // CI runners have no user namespaces for Chrome's sandbox; the page is our own code.
      ...(process.env.CI && process.platform === 'linux' ? ['--no-sandbox'] : []),
      new URL(BAKE_PAGE, base).href,
    ];
    chrome = spawn(chromePath(), args, { stdio: 'ignore' });
    chrome.on('error', settle.reject);
    return await done;
  } finally {
    clearTimeout(timer);
    if (chrome && chrome.exitCode === null) {
      const exited = new Promise((r) => chrome?.once('exit', r));
      chrome.kill();
      await exited;
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    await server.close();
  }
}

/** Bakes what changed and returns every face's result. */
export async function bakeAll(faces: FaceDocument[]): Promise<BakedFace[]> {
  const stamps = new Map(faces.map((f) => [f.id, stamp(f.id)]));
  const result = (id: string) => join(BAKE_DIR, id, 'result.json');
  const fresh = (id: string) =>
    existsSync(result(id)) && readFileSync(join(BAKE_DIR, id, 'stamp'), 'utf8') === stamps.get(id);
  const todo = faces.filter((f) => !fresh(f.id));
  const previewStamp = createHash('sha256');
  for (const file of ['lib/upcoming.ts', 'src/analog.ts', 'bake/page.ts']) {
    previewStamp.update(readFileSync(join(ROOT, 'apps/web', file)));
  }
  const digest = previewStamp.digest('hex');
  const marker = join(BAKE_DIR, 'upcoming/stamp');
  const previews = !existsSync(marker) || readFileSync(marker, 'utf8') !== digest;
  if (todo.length || previews) {
    console.log(`Baking ${todo.map((f) => f.id).join(', ')}`);
    for (const f of todo) rmSync(join(BAKE_DIR, f.id), { recursive: true, force: true });
    const out = await runChrome({ faces: todo, locale: 'en', previews });
    if (previews) writeFileSync(marker, digest);
    for (const b of out.faces) {
      writeFileSync(result(b.id), JSON.stringify(b));
      writeFileSync(join(BAKE_DIR, b.id, 'stamp'), stamps.get(b.id) as string);
    }
  }
  return faces.map((f) => JSON.parse(readFileSync(result(f.id), 'utf8')) as BakedFace);
}
