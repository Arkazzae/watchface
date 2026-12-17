// Face descriptions come from the changelog lines that introduced them, such as
// "- **Cathode.** Four amber tubes on an old circuit board.", so the text has one source.

export function faceDescriptions(changelog: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of changelog.matchAll(/^- \*\*([^*]+?)\.\*\* (.+)$/gm)) {
    const [, name, text] = m as unknown as [string, string, string];
    // The newest release comes first, so the first line about a face wins.
    if (!out.has(name)) out.set(name, text.trim());
  }
  return out;
}
