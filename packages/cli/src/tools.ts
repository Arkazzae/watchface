import { execFileSync } from 'node:child_process';

/** Runs a program and returns its output; its error output goes to the terminal. */
export function run(cmd: string, args: readonly string[]): string {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
}

export function runBinary(cmd: string, args: readonly string[]): Buffer {
  return execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 });
}

export class UsageError extends Error {}
