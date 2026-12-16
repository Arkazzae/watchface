// Serves the render page through Vite and runs one job in headless Chrome.

import { type ChildProcess, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { API, type Job, type JobResult, PAGE_PATH } from '@watchface/render/job';
import { createServer, type Plugin } from 'vite';
import { chromePath, ROOT } from './paths.ts';

export interface PageOutput {
  /** Folder for `resource/<name>.png` posts. */
  resources?: string;
  /** Folder for `shot/<name>.png` posts. */
  shots: string;
}

const TIMEOUT_MS = 120_000;

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    req.on('data', (d: Buffer) => parts.push(d));
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}

export async function runPage(job: Job, output: PageOutput): Promise<JobResult> {
  let settle!: { resolve: (r: JobResult) => void; reject: (e: Error) => void };
  const done = new Promise<JobResult>((resolve, reject) => {
    settle = { resolve, reject };
  });

  const api: Plugin = {
    name: 'watchface-page-api',
    configureServer(server) {
      server.middlewares.use(API, (req: IncomingMessage, res: ServerResponse) => {
        const path = req.url ?? '';
        if (req.method === 'GET' && path === '/job') {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(job));
          return;
        }
        readBody(req).then((body) => {
          const file = /^\/(resource|shot)\/([a-z0-9_]+\.png)$/.exec(path);
          const dir = file?.[1] === 'resource' ? output.resources : output.shots;
          if (file?.[2] && dir) {
            mkdirSync(dir, { recursive: true });
            writeFileSync(join(dir, file[2]), body);
          } else if (path === '/result') settle.resolve(JSON.parse(String(body)) as JobResult);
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
    // A reload in the middle of a bake would run the job twice.
    server: {
      host: '127.0.0.1',
      port: 0,
      hmr: false,
      watch: null,
      fs: { allow: [ROOT], deny: ['**/.keys/**', '.env', '.env.*', '*.{crt,pem,p12,jks}', '**/.git/**'] },
    },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  const profile = mkdtempSync(join(tmpdir(), 'watchface-chrome-'));
  let chrome: ChildProcess | undefined;
  const timer = setTimeout(
    () => settle.reject(new Error(`Chrome did not finish in ${TIMEOUT_MS / 1000} s`)),
    TIMEOUT_MS,
  );
  try {
    await server.listen();
    const base = server.resolvedUrls?.local[0];
    if (!base) throw new Error('Vite did not report a URL');
    chrome = spawn(
      chromePath(),
      [
        '--headless=new',
        '--no-first-run',
        '--force-color-profile=srgb',
        `--user-data-dir=${profile}`,
        new URL(PAGE_PATH, base).href,
      ],
      { stdio: 'ignore' },
    );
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
