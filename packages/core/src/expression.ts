// WFF arithmetic expressions such as `-43 + [SECOND] * 86 / 60`, evaluated for the preview.
// Face documents will come from other people, so this is a real parser and never eval.

export type Value = number | string;

export type Expr =
  | { kind: 'number'; value: number }
  | { kind: 'string'; value: string }
  | { kind: 'source'; name: string; at: number }
  | { kind: 'unary'; op: '-' | '!'; arg: Expr }
  | { kind: 'binary'; op: BinaryOp; left: Expr; right: Expr }
  | { kind: 'ternary'; test: Expr; then: Expr; else: Expr }
  | { kind: 'call'; name: FunctionName; args: Expr[] };

type BinaryOp = '||' | '&&' | '==' | '!=' | '<=' | '>=' | '<' | '>' | '+' | '-' | '*' | '/' | '%';

export class ExpressionError extends Error {
  readonly source: string;
  /** Zero-based offset into the source. */
  readonly position: number;
  readonly reason: string;
  constructor(source: string, position: number, reason: string) {
    super(`expression "${source}": ${reason} at column ${position + 1}`);
    this.source = source;
    this.position = position;
    this.reason = reason;
  }
}

const FUNCTIONS = {
  round: [1, Math.round],
  floor: [1, Math.floor],
  ceil: [1, Math.ceil],
  abs: [1, Math.abs],
  sqrt: [1, Math.sqrt],
  fract: [1, (v: number) => v - Math.floor(v)],
  sin: [1, Math.sin],
  cos: [1, Math.cos],
  tan: [1, Math.tan],
  rad: [1, (v: number) => (v * Math.PI) / 180],
  deg: [1, (v: number) => (v * 180) / Math.PI],
  pow: [2, Math.pow],
  clamp: [3, (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))],
} as const satisfies Record<string, readonly [number, (...args: number[]) => number]>;

type FunctionName = keyof typeof FUNCTIONS;

// Lowest precedence first.
const LEVELS: readonly (readonly BinaryOp[])[] = [
  ['||'],
  ['&&'],
  ['==', '!='],
  ['<=', '>=', '<', '>'],
  ['+', '-'],
  ['*', '/', '%'],
];

interface Token {
  text: string;
  at: number;
}

const TOKEN = /\s*(\[[^\]]*\]|\d+\.?\d*|\.\d+|"[^"]*"|[A-Za-z_]\w*|\|\||&&|[=!<>]=|[-+*/%()<>?:,!]|\S)/gy;

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  for (let m = TOKEN.exec(source); m; m = TOKEN.exec(source)) {
    const text = m[1] as string;
    tokens.push({ text, at: m.index + m[0].length - text.length });
  }
  return tokens;
}

export function parseExpression(source: string): Expr {
  const tokens = tokenize(source);
  let i = 0;
  const peek = () => tokens[i]?.text;
  const here = () => tokens[i]?.at ?? source.length;
  const fail = (reason: string): never => {
    throw new ExpressionError(source, here(), reason);
  };
  const describe = () => (i < tokens.length ? `"${peek()}"` : 'end of input');
  const expect = (text: string) => {
    if (peek() !== text) fail(`expected "${text}", found ${describe()}`);
    i++;
  };

  function ternary(): Expr {
    const test = binary(0);
    if (peek() !== '?') return test;
    i++;
    const then = ternary();
    expect(':');
    return { kind: 'ternary', test, then, else: ternary() };
  }

  function binary(level: number): Expr {
    const ops = LEVELS[level];
    if (!ops) return unary();
    let left = binary(level + 1);
    for (let op = peek(); op && (ops as readonly string[]).includes(op); op = peek()) {
      i++;
      left = { kind: 'binary', op: op as BinaryOp, left, right: binary(level + 1) };
    }
    return left;
  }

  function unary(): Expr {
    const token = tokens[i];
    if (!token) return fail('unexpected end of input');
    const { text, at } = token;
    if (text === '-' || text === '!') {
      i++;
      return { kind: 'unary', op: text, arg: unary() };
    }
    if (text === '(') {
      i++;
      const inner = ternary();
      expect(')');
      return inner;
    }
    if (text.startsWith('[')) {
      if (!text.endsWith(']')) fail('unclosed "["');
      const name = text.slice(1, -1).trim();
      if (!/^[A-Za-z_][\w.]*$/.test(name)) fail(`invalid source name "${text}"`);
      i++;
      return { kind: 'source', name, at };
    }
    if (text === '"') fail('unclosed string');
    if (text.startsWith('"')) {
      i++;
      return { kind: 'string', value: text.slice(1, -1) };
    }
    if (/^[\d.]/.test(text) && text !== '.') {
      i++;
      return { kind: 'number', value: Number(text) };
    }
    if (/^[A-Za-z_]/.test(text)) {
      if (!Object.hasOwn(FUNCTIONS, text)) fail(`unknown function "${text}"`);
      const name = text as FunctionName;
      i++;
      expect('(');
      const args = [ternary()];
      while (peek() === ',') {
        i++;
        args.push(ternary());
      }
      expect(')');
      const arity = FUNCTIONS[name][0];
      if (args.length !== arity) {
        i--;
        fail(`${name}() takes ${arity} argument${arity === 1 ? '' : 's'}, got ${args.length}`);
      }
      return { kind: 'call', name, args };
    }
    return fail(`unexpected ${describe()}`);
  }

  if (tokens.length === 0) fail('empty expression');
  const expr = ternary();
  if (i < tokens.length) fail(`unexpected ${describe()}`);
  return expr;
}

/** Source names an expression reads, such as `SECOND` for `[SECOND]`. */
export function expressionSources(expr: Expr): string[] {
  switch (expr.kind) {
    case 'number':
    case 'string':
      return [];
    case 'source':
      return [expr.name];
    case 'unary':
      return expressionSources(expr.arg);
    case 'binary':
      return [...expressionSources(expr.left), ...expressionSources(expr.right)];
    case 'ternary':
      return [expr.test, expr.then, expr.else].flatMap(expressionSources);
    case 'call':
      return expr.args.flatMap(expressionSources);
  }
}

export type WatchValues = Readonly<Record<string, Value>>;

const truthy = (v: Value) => (typeof v === 'string' ? v !== '' : v !== 0 && !Number.isNaN(v));

function equal(a: Value, b: Value): boolean {
  return typeof a === typeof b ? a === b : Number(a) === Number(b);
}

const ARITHMETIC: Record<'-' | '*' | '/' | '%', (a: number, b: number) => number> = {
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '%': (a, b) => a % b,
};

function binaryValue(op: BinaryOp, a: Value, b: Value): Value {
  switch (op) {
    case '||':
      return truthy(a) || truthy(b) ? 1 : 0;
    case '&&':
      return truthy(a) && truthy(b) ? 1 : 0;
    case '==':
      return equal(a, b) ? 1 : 0;
    case '!=':
      return equal(a, b) ? 0 : 1;
    case '<':
      return a < b ? 1 : 0;
    case '>':
      return a > b ? 1 : 0;
    case '<=':
      return a <= b ? 1 : 0;
    case '>=':
      return a >= b ? 1 : 0;
    case '+':
      return typeof a === 'string' || typeof b === 'string' ? `${a}${b}` : a + b;
    default:
      return ARITHMETIC[op](Number(a), Number(b));
  }
}

function run(expr: Expr, values: WatchValues, source: string): Value {
  switch (expr.kind) {
    case 'number':
    case 'string':
      return expr.value;
    case 'source': {
      const value = values[expr.name];
      if (value === undefined) {
        throw new ExpressionError(source, expr.at, `the preview has no value for source [${expr.name}]`);
      }
      return value;
    }
    case 'unary': {
      const v = run(expr.arg, values, source);
      return expr.op === '-' ? -Number(v) : truthy(v) ? 0 : 1;
    }
    case 'binary':
      return binaryValue(expr.op, run(expr.left, values, source), run(expr.right, values, source));
    case 'ternary':
      return truthy(run(expr.test, values, source)) ? run(expr.then, values, source) : run(expr.else, values, source);
    case 'call': {
      const fn = FUNCTIONS[expr.name][1] as (...args: number[]) => number;
      return fn(...expr.args.map((a) => Number(run(a, values, source))));
    }
  }
}

export function evaluate(source: string, values: WatchValues): Value {
  return run(parseExpression(source), values, source);
}

/** Whether an expression holds, as a WFF Condition reads it: not 0, NaN or an empty string. */
export function holds(source: string, values: WatchValues): boolean {
  return truthy(evaluate(source, values));
}
