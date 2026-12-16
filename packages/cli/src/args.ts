import { UsageError } from './tools.ts';

export interface Command {
  name: 'build' | 'install' | 'compare';
  face: string;
  serial?: string;
  options: Record<string, string>;
  ambient: boolean;
}

export const USAGE = `Usage:
  pnpm face build <face>
  pnpm face install <face> [--serial <device>]
  pnpm face compare <face> [--serial <device>] [--option <id>=<choice>]... [--ambient]`;

export function parseArgs(argv: readonly string[]): Command {
  const [name, face, ...rest] = argv;
  if (name !== 'build' && name !== 'install' && name !== 'compare') throw new UsageError(USAGE);
  if (!face || face.startsWith('-')) throw new UsageError(USAGE);
  const command: Command = { name, face, options: {}, ambient: false };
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
    } else if (flag === '--ambient' && name === 'compare') command.ambient = true;
    else throw new UsageError(`Unknown argument ${flag}\n${USAGE}`);
  }
  return command;
}
