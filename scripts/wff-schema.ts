// Turns Google's WFF schemas (XSD 1.1, which xmllint cannot read) into the JSON table that
// packages/core uses for its structural check. Run `pnpm schema` after updating third_party/wff-xsd.
//
// The table keeps only what the check needs: which children and attributes each element
// declaration allows, which children and attributes are required, and enumerated values. It
// does not capture order, maximum counts, patterns or assertions, so it does not replace
// Google's validator.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  childElements,
  parseXml,
  type SchemaTable,
  type TableAttribute,
  type TableElement,
  type XmlElement,
} from '@watchface/core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const XSD_DIR = join(root, 'third_party/wff-xsd');
export const TABLE_FILE = join(root, 'packages/core/src/wff-schema.json');

type Kind = 'element' | 'complexType' | 'simpleType' | 'group' | 'attributeGroup' | 'attribute';
const KINDS: readonly Kind[] = ['element', 'complexType', 'simpleType', 'group', 'attributeGroup', 'attribute'];

const local = (node: XmlElement) => node.name.replace(/^xs:/, '');

function xsdFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith('.xsd'))
    .map((e) => join(e.parentPath, e.name))
    .sort();
}

export function buildTable(dir = XSD_DIR): SchemaTable {
  const top = Object.fromEntries(KINDS.map((k) => [k, new Map<string, XmlElement>()])) as Record<
    Kind,
    Map<string, XmlElement>
  >;
  for (const file of xsdFiles(dir)) {
    for (const node of childElements(parseXml(readFileSync(file, 'utf8')))) {
      const kind = local(node) as Kind;
      const name = node.attrs.name;
      if (!KINDS.includes(kind) || typeof name !== 'string') continue;
      if (top[kind].has(name)) throw new Error(`${file}: ${kind} "${name}" is declared twice`);
      top[kind].set(name, node);
    }
  }
  const get = (kind: Kind, name: unknown) => (typeof name === 'string' ? top[kind].get(name) : undefined);
  const required = (kind: Kind, name: unknown): XmlElement => {
    const node = get(kind, name);
    if (!node) throw new Error(`unresolved ${kind} reference "${String(name)}"`);
    return node;
  };

  function enumeration(attribute: XmlElement): string[] | undefined {
    const type =
      childElements(attribute).find((n) => local(n) === 'simpleType') ?? get('simpleType', attribute.attrs.type);
    const restriction = type && childElements(type).find((n) => local(n) === 'restriction');
    if (!restriction) return undefined;
    const kids = childElements(restriction);
    const values = kids.filter((n) => local(n) === 'enumeration').map((n) => String(n.attrs.value));
    return values.length && !kids.some((n) => local(n) === 'pattern') ? values : undefined;
  }

  const elements: TableElement[] = [];
  const ids = new Map<XmlElement, number>();

  function declare(decl: XmlElement): number {
    const known = ids.get(decl);
    if (known !== undefined) return known;
    const id = elements.length;
    ids.set(decl, id);
    const entry: TableElement = { name: String(decl.attrs.name), children: {}, attributes: {} };
    elements.push(entry);
    const kids = new Map<string, XmlElement>();
    const attrs: Record<string, TableAttribute> = {};
    const type = get('complexType', decl.attrs.type);
    if (type) collect(type, kids, attrs);
    collect(decl, kids, attrs);
    entry.attributes = attrs;
    const needed = [...(type ? needs(type) : []), ...needs(decl)];
    if (needed.length) entry.required = needed;
    for (const [name, child] of kids) entry.children[name] = declare(child);
    return id;
  }

  function collect(node: XmlElement, kids: Map<string, XmlElement>, attrs: Record<string, TableAttribute>) {
    for (const n of childElements(node)) {
      const kind = local(n);
      if (kind === 'element') {
        const ref = n.attrs.ref;
        const name = String(ref ?? n.attrs.name);
        const decl = ref ? required('element', ref) : n;
        // An abstract head such as AnimatableImageElement never appears itself, only its substitutes.
        if (decl.attrs.abstract !== 'true') kids.set(name, decl);
        for (const [other, e] of top.element) if (e.attrs.substitutionGroup === name) kids.set(other, e);
      } else if (kind === 'attribute') {
        const ref = n.attrs.ref;
        const decl = ref ? required('attribute', ref) : n;
        const values = enumeration(decl);
        attrs[String(ref ?? n.attrs.name)] = { required: n.attrs.use === 'required', ...(values && { values }) };
      } else if ((kind === 'group' || kind === 'attributeGroup') && n.attrs.ref) {
        collect(required(kind, n.attrs.ref), kids, attrs);
      } else if (kind === 'extension') {
        const base = get('complexType', n.attrs.base);
        if (base) collect(base, kids, attrs);
        collect(n, kids, attrs);
      } else if (
        ['complexType', 'complexContent', 'simpleContent', 'all', 'choice', 'sequence', 'restriction'].includes(kind)
      ) {
        collect(n, kids, attrs);
      }
    }
  }

  const occurs = (n: XmlElement) => (n.attrs.minOccurs === undefined ? 1 : Number(n.attrs.minOccurs));

  /** Child name groups the content needs: at least one name of each group must appear. */
  function needs(node: XmlElement): string[][] {
    const out: string[][] = [];
    for (const n of childElements(node)) out.push(...particle(n));
    return out;
  }

  function particle(n: XmlElement): string[][] {
    const kind = local(n);
    if (['element', 'group', 'choice', 'sequence', 'all'].includes(kind) && occurs(n) === 0) return [];
    if (kind === 'element') {
      const name = String(n.attrs.ref ?? n.attrs.name);
      const head = n.attrs.ref ? get('element', n.attrs.ref) : n;
      const names = head?.attrs.abstract === 'true' ? [] : [name];
      for (const [other, e] of top.element) if (e.attrs.substitutionGroup === name) names.push(other);
      return [names];
    }
    if (kind === 'group' && n.attrs.ref) return needs(required('group', n.attrs.ref));
    if (kind === 'choice') {
      const branches = childElements(n).map(particle);
      // Any branch that needs nothing satisfies the choice; otherwise one of the branches' children must appear.
      if (!branches.length || branches.some((b) => !b.length)) return [];
      return [[...new Set(branches.flat(2))]];
    }
    if (kind === 'extension') {
      const base = get('complexType', n.attrs.base);
      return [...(base ? needs(base) : []), ...needs(n)];
    }
    if (['complexType', 'complexContent', 'sequence', 'all', 'restriction'].includes(kind)) return needs(n);
    return [];
  }

  const rootId = declare(required('element', 'WatchFace'));
  const sources = new Set<string>();
  const sourcePatterns = new Set<string>();
  for (const file of xsdFiles(dir).filter((f) => f.endsWith('sourceType.xsd'))) {
    for (const type of childElements(parseXml(readFileSync(file, 'utf8')))) {
      for (const v of enumeration({ name: 'xs:attribute', attrs: {}, children: [type] }) ?? []) sources.add(v);
      for (const restriction of childElements(type).filter((n) => local(n) === 'restriction')) {
        for (const p of childElements(restriction))
          if (local(p) === 'pattern') sourcePatterns.add(String(p.attrs.value));
      }
    }
  }
  return { root: rootId, elements, sources: [...sources].sort(), sourcePatterns: [...sourcePatterns].sort() };
}

export function tableJson(table: SchemaTable): string {
  return `${JSON.stringify(table, null, 2)}\n`;
}

if (import.meta.main) {
  writeFileSync(TABLE_FILE, tableJson(buildTable()));
  console.log(`Wrote ${TABLE_FILE.replace(`${root}/`, '')}`);
}
