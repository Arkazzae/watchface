#!/usr/bin/env node
import { parseArgs } from './args.ts';
import { build } from './build.ts';
import { compare } from './compare.ts';
import { install } from './install.ts';
import { UsageError } from './tools.ts';

try {
  const command = parseArgs(process.argv.slice(2));
  if (command.name === 'build') await build(command.face);
  else if (command.name === 'install') install(command.face, command.serial);
  else await compare(command.face, command);
} catch (e) {
  console.error(e instanceof UsageError || e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
