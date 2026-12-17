// Turns docs/INSTALL.md into the guide page, so the guide has one source. It reads only the
// Markdown the guide uses: headings, paragraphs, lists, tables, bold, code and links.
// A table headed "Windows | macOS and Linux" becomes a set of commands with a switch.

export interface Guide {
  title: string;
  /** Everything after the title. */
  html: string;
  /** Ids of the second level headings, in order. */
  sections: { id: string; title: string }[];
}

const OS_HEADER = ['Windows', 'macOS and Linux'];
export const ONE_FACE_ID = 'one-face-without-the-app';

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Bold, code and links. Code is taken first, so nothing inside it is formatted. */
export function inline(md: string, linkBase = ''): string {
  const out: string[] = [];
  const re = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (let m = re.exec(md); m; m = re.exec(md)) {
    out.push(escapeHtml(md.slice(last, m.index)));
    if (m[1] !== undefined) out.push(`<code>${escapeHtml(m[1])}</code>`);
    else if (m[2] !== undefined) out.push(`<strong>${inline(m[2], linkBase)}</strong>`);
    else {
      const href = /^[a-z]+:/.test(m[4] as string) ? (m[4] as string) : linkBase + m[4];
      out.push(`<a href="${escapeHtml(href)}">${inline(m[3] as string, linkBase)}</a>`);
    }
    last = m.index + m[0].length;
  }
  out.push(escapeHtml(md.slice(last)));
  return out.join('');
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

function table(rows: string[], linkBase: string): string {
  const [head = '', , ...body] = rows;
  const header = cells(head);
  const data = body.map(cells);
  if (header.join('|') === OS_HEADER.join('|')) {
    const variants = header.map((name, col) => {
      const os = col === 0 ? 'windows' : 'unix';
      const lines = data.map((r) => {
        const cmd = /^`([^`]+)`$/.exec(r[col] ?? '');
        if (!cmd) throw new Error(`INSTALL.md: a command cell is not plain code: ${r[col]}`);
        return `<li><code>${escapeHtml(cmd[1] as string)}</code></li>`;
      });
      return `<div class="os" data-os="${os}"><p class="os-name">${name}</p><ul class="cmd-list">${lines.join('')}</ul></div>`;
    });
    return `<div class="commands">${variants.join('')}</div>`;
  }
  const th = header.map((h) => `<th>${inline(h, linkBase)}</th>`).join('');
  const tr = data.map((r) => `<tr>${r.map((c) => `<td>${inline(c, linkBase)}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
}

function listItem(text: string, linkBase: string): string {
  // An item that starts with a bold lead such as "**One face without the app.**" can be linked to.
  const lead = /^\*\*([^*]+?)\.?\*\*/.exec(text);
  const id = lead ? ` id="${slug(lead[1] as string)}"` : '';
  return `<li${id}>${inline(text, linkBase)}</li>`;
}

export function renderGuide(md: string, linkBase = ''): Guide {
  const lines = md.replace(/\r/g, '').split('\n');
  const html: string[] = [];
  const sections: Guide['sections'] = [];
  let title = '';
  let i = 0;
  const take = (test: (l: string) => boolean) => {
    const block: string[] = [];
    while (i < lines.length && test(lines[i] as string)) block.push(lines[i++] as string);
    return block;
  };
  while (i < lines.length) {
    const line = lines[i] as string;
    if (!line.trim()) {
      i++;
    } else if (line.startsWith('# ')) {
      title = line.slice(2).trim();
      i++;
    } else if (line.startsWith('## ')) {
      const text = line.slice(3).trim();
      const id = slug(text.replace(/^\d+\.\s*/, ''));
      sections.push({ id, title: text });
      html.push(`<h2 id="${id}">${inline(text, linkBase)}</h2>`);
      i++;
    } else if (line.startsWith('|')) {
      html.push(
        table(
          take((l) => l.startsWith('|')),
          linkBase,
        ),
      );
    } else if (/^\d+\.\s/.test(line)) {
      const items = take((l) => /^\d+\.\s/.test(l)).map((l) => listItem(l.replace(/^\d+\.\s+/, ''), linkBase));
      html.push(`<ol>${items.join('')}</ol>`);
    } else if (/^-\s/.test(line)) {
      const items = take((l) => /^-\s/.test(l)).map((l) => listItem(l.slice(2), linkBase));
      html.push(`<ul>${items.join('')}</ul>`);
    } else {
      const para = take((l) => !!l.trim() && !/^(#|\||\d+\.\s|-\s)/.test(l));
      html.push(`<p>${inline(para.join(' '), linkBase)}</p>`);
    }
  }
  const out = html.join('\n');
  if (!title) throw new Error('INSTALL.md has no title');
  if (!out.includes('class="commands"')) throw new Error('INSTALL.md has no "Windows | macOS and Linux" table');
  if (!out.includes(`id="${ONE_FACE_ID}"`)) throw new Error('INSTALL.md has no "One face without the app" item');
  return { title, html: out, sections };
}
