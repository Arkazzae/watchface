export type AttrValue = string | number | boolean | undefined;

export interface XmlElement {
  name: string;
  attrs: Record<string, AttrValue>;
  children: XmlNode[];
  /** Serialize children on one line, for elements whose text content is whitespace sensitive. */
  inline?: boolean;
}

export type XmlNode = XmlElement | string;

type Child = XmlNode | XmlNode[] | false | null | undefined | 0 | '';

export function el(name: string, attrs: Record<string, AttrValue> = {}, children: Child | Child[] = []): XmlElement {
  const flat = ([children] as unknown[]).flat(Number.POSITIVE_INFINITY) as (
    | XmlNode
    | false
    | null
    | undefined
    | 0
    | ''
  )[];
  return { name, attrs, children: flat.filter((c): c is XmlNode => Boolean(c)) };
}

/** An element whose children are written without line breaks, such as text with parameters. */
export function inline(name: string, attrs: Record<string, AttrValue>, children: Child | Child[]): XmlElement {
  return { ...el(name, attrs, children), inline: true };
}

export function escapeXml(value: AttrValue): string {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function openTag(node: XmlElement): string {
  const attrs = Object.entries(node.attrs)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => ` ${k}="${escapeXml(v)}"`)
    .join('');
  return `<${node.name}${attrs}`;
}

/** Writes an element with one space of indentation per level. */
export function serialize(node: XmlElement, flat = false): string {
  const open = openTag(node);
  if (node.children.length === 0) return `${open}/>`;
  if (flat || node.inline || node.children.some((c) => typeof c === 'string')) {
    const body = node.children.map((c) => (typeof c === 'string' ? escapeXml(c) : serialize(c, true))).join('');
    return `${open}>${body}</${node.name}>`;
  }
  const body = node.children.map((c) => serialize(c as XmlElement)).join('\n');
  return `${open}>\n${body.replace(/^/gm, ' ')}\n</${node.name}>`;
}

export const XML_HEADER = '<?xml version="1.0" encoding="utf-8"?>\n';

export function xmlDocument(root: XmlElement): string {
  return `${XML_HEADER}${serialize(root)}\n`;
}

export class XmlParseError extends Error {}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (match, ref: string) => {
    if (ref.startsWith('#x')) return String.fromCodePoint(Number.parseInt(ref.slice(2), 16));
    if (ref.startsWith('#')) return String.fromCodePoint(Number.parseInt(ref.slice(1), 10));
    return ENTITIES[ref] ?? match;
  });
}

/**
 * A small non-validating parser: elements, attributes, text, comments, CDATA and
 * processing instructions. Enough for our own output and Google's schema files.
 */
export function parseXml(source: string): XmlElement {
  let i = 0;
  function fail(message: string): never {
    const line = source.slice(0, i).split('\n').length;
    throw new XmlParseError(`XML line ${line}: ${message}`);
  }
  const skipPast = (end: string) => {
    const at = source.indexOf(end, i);
    if (at < 0) fail(`missing "${end}"`);
    i = at + end.length;
  };
  const stack: XmlElement[] = [];
  let root: XmlElement | undefined;

  while (i < source.length) {
    if (source.startsWith('<!--', i)) skipPast('-->');
    else if (source.startsWith('<?', i)) skipPast('?>');
    else if (source.startsWith('<![CDATA[', i)) {
      const start = i + 9;
      skipPast(']]>');
      stack.at(-1)?.children.push(source.slice(start, i - 3));
    } else if (source.startsWith('<!', i)) skipPast('>');
    else if (source.startsWith('</', i)) {
      const m = /^<\/([^\s>]+)\s*>/.exec(source.slice(i));
      if (!m) fail('malformed closing tag');
      const name = m[1];
      const open = stack.pop();
      if (open?.name !== name) fail(`</${name}> does not close <${open?.name ?? 'nothing'}>`);
      i += m[0].length;
    } else if (source[i] === '<') {
      const m = /^<([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/.exec(source.slice(i));
      if (!m) fail('malformed tag');
      const [whole, name = '', attrText = '', selfClosing] = m;
      const attrs: Record<string, string> = {};
      for (const a of attrText.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
        const key = a[1] as string;
        if (key in attrs) fail(`duplicate attribute ${key} on <${name}>`);
        attrs[key] = decode(a[2] ?? a[3] ?? '');
      }
      const node: XmlElement = { name, attrs, children: [] };
      const parent = stack.at(-1);
      if (parent) parent.children.push(node);
      else if (root) fail('more than one root element');
      else root = node;
      if (!selfClosing) stack.push(node);
      i += whole.length;
    } else {
      const end = source.indexOf('<', i);
      const text = source.slice(i, end < 0 ? source.length : end);
      const parent = stack.at(-1);
      if (parent) parent.children.push(decode(text));
      else if (text.trim()) fail('text outside the root element');
      i = end < 0 ? source.length : end;
    }
  }
  if (stack.length) fail(`<${stack.at(-1)?.name}> is not closed`);
  if (!root) return fail('no root element');
  return root;
}

export function childElements(node: XmlElement): XmlElement[] {
  return node.children.filter((c): c is XmlElement => typeof c !== 'string');
}

/** Depth-first, including the node itself. Elements named `skip` are left out with their children. */
export function* descendants(node: XmlElement, skip?: string): Generator<XmlElement> {
  if (node.name === skip) return;
  yield node;
  for (const c of childElements(node)) yield* descendants(c, skip);
}
