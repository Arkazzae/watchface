import type { DigitPart, TextLayer } from './document.ts';
import { evaluate, type WatchValues } from './expression.ts';
import type { ClockDigits } from './watch-data.ts';

/** Fills `%s` and `%d` with the arguments in order, and turns `%%` into `%`, as WFF Template does. */
export function formatTemplate(template: string, args: readonly unknown[]): string {
  let next = 0;
  return template.replace(/%([sd%])/g, (_, kind: string) => (kind === '%' ? '%' : String(args[next++])));
}

/** The string a text layer shows for the given watch values. */
export function layerText(layer: TextLayer, values: WatchValues): string {
  const text = formatTemplate(
    layer.template,
    layer.values.map((v) => evaluate(v, values)),
  );
  return layer.upper ? text.toUpperCase() : text;
}

/** The character a DigitalClock slot shows. */
export function digitAt(part: DigitPart, { hh, mm }: ClockDigits): string {
  const [pair, index] = part.split('_') as ['hh' | 'mm', '10' | '1'];
  const digits = pair === 'hh' ? hh : mm;
  return digits[index === '10' ? 0 : 1] ?? '';
}
