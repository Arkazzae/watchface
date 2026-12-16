import { describe, expect, it } from 'vitest';
import { ExpressionError, evaluate, expressionSources, parseExpression } from '../src/expression.ts';

const values = { SECOND: 30, HEART_RATE: 72, STEP_COUNT: 6842 };
const run = (src: string, v: Record<string, number | string> = values) => evaluate(src, v);

describe('evaluate', () => {
  it('follows arithmetic precedence and left associativity', () => {
    expect(run('2 + 3 * 4')).toBe(14);
    expect(run('(2 + 3) * 4')).toBe(20);
    expect(run('10 - 4 - 3')).toBe(3);
    expect(run('24 / 4 / 3')).toBe(2);
    expect(run('7 % 4 * 2')).toBe(6);
    expect(run('-2 * -3')).toBe(6);
  });

  it('ranks comparison above logic and logic above the ternary', () => {
    expect(run('1 + 1 == 2 && 3 > 2')).toBe(1);
    expect(run('0 || 2 < 1')).toBe(0);
    expect(run('1 == 1 ? 5 : 6')).toBe(5);
    expect(run('!0 && !1')).toBe(0);
  });

  it('nests ternaries to the right', () => {
    expect(run('0 ? 1 : 0 ? 2 : 3')).toBe(3);
    expect(run('1 ? 0 ? 7 : 8 : 9')).toBe(8);
  });

  it('reads sources and calls functions', () => {
    expect(run('-43 + [SECOND] * 86 / 60')).toBe(0);
    expect(run('clamp([SECOND], 0, 10)')).toBe(10);
    expect(run('round(pow(2, 0.5) * 100)')).toBe(141);
  });

  it('returns strings and compares them', () => {
    expect(run('[HEART_RATE] > 0 ? [HEART_RATE] : "--"', { HEART_RATE: 0 })).toBe('--');
    expect(run('[HEART_RATE] > 0 ? [HEART_RATE] : "--"', { HEART_RATE: 64 })).toBe(64);
    expect(run('"a" == "a"')).toBe(1);
    expect(run('"bpm: " + 72')).toBe('bpm: 72');
  });

  it('rejects a source the preview does not know', () => {
    expect(() => run('[NOPE] + 1')).toThrow(/no value for source \[NOPE\] at column 1/);
  });
});

describe('parseExpression', () => {
  const failure = (src: string) => {
    try {
      parseExpression(src);
    } catch (e) {
      if (e instanceof ExpressionError) return { reason: e.reason, column: e.position + 1 };
      throw e;
    }
    throw new Error(`"${src}" parsed`);
  };

  it.each([
    ['', 'empty expression', 1],
    ['1 +', 'unexpected end of input', 4],
    ['(1 + 2', 'expected ")", found end of input', 7],
    ['1 2', 'unexpected "2"', 3],
    ['1 ? 2', 'expected ":", found end of input', 6],
    ['"open', 'unclosed string', 1],
    ['[SECOND', 'unclosed "["', 1],
    ['[] + 1', 'invalid source name "[]"', 1],
    ['eval(1)', 'unknown function "eval"', 1],
    ['clamp(1, 2)', 'clamp() takes 3 arguments, got 2', 11],
    ['1 # 2', 'unexpected "#"', 3],
  ])('reports %j as %s', (src, reason, column) => {
    expect(failure(src)).toEqual({ reason, column });
  });

  it('lists the sources an expression reads', () => {
    expect(expressionSources(parseExpression('[A] > 0 ? floor([B]) : -[C]'))).toEqual(['A', 'B', 'C']);
  });
});
