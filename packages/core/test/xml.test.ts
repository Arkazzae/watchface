import { describe, expect, it } from 'vitest';
import { el, escapeXml, inline, parseXml, serialize } from '../src/xml.ts';

describe('escapeXml', () => {
  it('escapes markup and quotes but leaves apostrophes', () => {
    expect(escapeXml(`<a href="x">Tom & Jerry's</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry's&lt;/a&gt;");
  });
});

describe('serialize', () => {
  it('indents element children by one space and drops empty attributes and children', () => {
    const tree = el('A', { x: 1, skip: undefined }, [el('B', { v: 'a"b' }, [el('C')]), false, null]);
    expect(serialize(tree)).toBe('<A x="1">\n <B v="a&quot;b">\n  <C/>\n </B>\n</A>');
  });

  it('keeps text and inline elements on one line, escaped', () => {
    const tree = el(
      'Text',
      {},
      inline('Font', {}, inline('Template', {}, ['5 < 6 & %s', el('Parameter', { expression: '[A] > 1' })])),
    );
    expect(serialize(tree)).toBe(
      '<Text>\n <Font><Template>5 &lt; 6 &amp; %s<Parameter expression="[A] &gt; 1"/></Template></Font>\n</Text>',
    );
  });
});

describe('parseXml', () => {
  it('reads what serialize writes', () => {
    const tree = el('A', { x: '1 & 2' }, [el('B', {}, ['x < y'])]);
    expect(parseXml(`<?xml version="1.0"?>\n<!-- c -->\n${serialize(tree)}`)).toEqual({
      name: 'A',
      attrs: { x: '1 & 2' },
      children: ['\n ', { name: 'B', attrs: {}, children: ['x < y'] }, '\n'],
    });
  });

  it('decodes entities and CDATA', () => {
    expect(parseXml(`<a t='&#65;&#x42;&apos;'><![CDATA[<raw>]]></a>`)).toEqual({
      name: 'a',
      attrs: { t: "AB'" },
      children: ['<raw>'],
    });
  });

  it.each([
    ['<a><b></a>', 'XML line 1: </a> does not close <b>'],
    ['<a>', 'XML line 1: <a> is not closed'],
    ['<a/><b/>', 'XML line 1: more than one root element'],
    ['<a x="1" x="2"/>', 'XML line 1: duplicate attribute x on <a>'],
    ['', 'XML line 1: no root element'],
  ])('rejects %j', (src, message) => {
    expect(() => parseXml(src)).toThrow(message);
  });
});
