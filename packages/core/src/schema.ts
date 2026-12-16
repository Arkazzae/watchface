import table from './wff-schema.json' with { type: 'json' };
import { childElements, type XmlElement } from './xml.ts';

export interface TableAttribute {
  required: boolean;
  values?: string[];
}

export interface TableElement {
  name: string;
  /** Allowed child element name to its declaration index. */
  children: Record<string, number>;
  attributes: Record<string, TableAttribute>;
}

/** Generated from third_party/wff-xsd by scripts/wff-schema.ts. */
export interface SchemaTable {
  root: number;
  elements: TableElement[];
  /** Data source names, such as SECOND or HEART_RATE. */
  sources: string[];
}

export const WFF_SCHEMA = table as SchemaTable;
export const WFF_SOURCES: ReadonlySet<string> = new Set(WFF_SCHEMA.sources);

/**
 * Checks element names, allowed children, required and unknown attributes, and enumerated
 * values against Google's WFF 4 schema. Not a full XSD 1.1 validation: order, counts,
 * patterns and assertions are not checked.
 */
export function checkStructure(root: XmlElement, schema: SchemaTable = WFF_SCHEMA): string[] {
  const errors: string[] = [];
  const rootDecl = schema.elements[schema.root];
  if (!rootDecl || root.name !== rootDecl.name) {
    return [`the root element must be <${rootDecl?.name}>, got <${root.name}>`];
  }
  const visit = (node: XmlElement, decl: TableElement, path: string) => {
    for (const [name, value] of Object.entries(node.attrs)) {
      if (value === undefined) continue;
      const attr = decl.attributes[name];
      if (!attr) errors.push(`${path}: unknown attribute ${name}`);
      else if (attr.values && !attr.values.includes(String(value))) {
        errors.push(`${path}: ${name}="${value}" is not one of ${attr.values.join(', ')}`);
      }
    }
    for (const [name, attr] of Object.entries(decl.attributes)) {
      if (attr.required && node.attrs[name] === undefined) errors.push(`${path}: missing attribute ${name}`);
    }
    childElements(node).forEach((child, i) => {
      const index = decl.children[child.name];
      const childDecl = index === undefined ? undefined : schema.elements[index];
      if (!childDecl) errors.push(`${path}: <${child.name}> is not allowed here`);
      else visit(child, childDecl, `${path}/${child.name}[${i}]`);
    });
  };
  visit(root, rootDecl, root.name);
  return errors;
}
