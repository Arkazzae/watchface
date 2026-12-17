import { isWffSource, type Value } from '@watchface/core';
import { UsageError } from './tools.ts';

export interface Command {
  name: 'build' | 'install' | 'compare';
  face: string;
  serial?: string;
  options: Record<string, string>;
  ambient: boolean;
  /** Readings the watch shows, by data source, for `compare`. */
  values: Record<string, Value>;
}

export const USAGE = `Usage:
  pnpm face build <face>
  pnpm face install <face> [--serial <device>]
  pnpm face compare <face> [--serial <device>] [--option <id>=<choice>]... [--set <SOURCE>=<value>]... [--ambient]`;

export function parseArgs(argv: readonly string[]): Command {
  const [name, face, ...rest] = argv;
  if (name !== 'build' && name !== 'install' && name !== 'compare') throw new UsageError(USAGE);
  if (!face || face.startsWith('-')) throw new UsageError(USAGE);
  const command: Command = { name, face, options: {}, ambient: false, values: {} };
  for (let i = 0; i < rest.length; i++) {
    const flag = rest[i];
    const value = () => {
      const v = rest[++i];
      if (v === undefined || v.startsWith('--')) throw new UsageError(`${flag} needs a value\n${USAGE}`);
      return v;
    };
    if (flag === '--serial' && name !== 'build') command.serial = value();
    else if (flag === '--option' && name === 'compare') {
      const m = /^([a-z][a-z0-9_]*)=([a-z][a-z0-9_]*)$/.exec(value());
      if (!m?.[1] || !m[2]) throw new UsageError(`--option takes <id>=<choice>\n${USAGE}`);
      command.options[m[1]] = m[2];
    } else if (flag === '--set' && name === 'compare') {
      const m = /^([A-Z][A-Z0-9_.]*)=(.*)$/.exec(value());
      if (!m?.[1] || m[2] === undefined)
        throw new UsageError(`--set takes <SOURCE>=<value>, such as STEP_COUNT=0\n${USAGE}`);
      if (!isWffSource(m[1])) throw new UsageError(`--set: ${m[1]} is not a Watch Face Format data source`);
      command.values[m[1]] = /^-?\d+(\.\d+)?$/.test(m[2]) ? Number(m[2]) : m[2];
    } else if (flag === '--ambient' && name === 'compare') command.ambient = true;
    else throw new UsageError(`Unknown argument ${flag}\n${USAGE}`);
  }
  return command;
}
