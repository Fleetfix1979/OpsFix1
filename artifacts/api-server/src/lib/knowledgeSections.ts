/** Search-only projections. Never write these boundaries back to an article. */
export const SECTION_INDEX_VERSION = "sections-v1";

export function splitKnowledgeSections(body: string) {
  const sections: { heading: string; content: string }[] = [];
  let heading = "";
  let lines: string[] = [];
  const flush = () => {
    const content = lines.join("\n").trim();
    if (content) sections.push({ heading, content });
    lines = [];
  };
  for (const line of body.split("\n")) {
    const markdown = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/);
    const question = line.match(/^\s*(?:(?:\*\*)?(?:Q(?:uestion)?\s*[:.)-]\s*|\d+[.)]\s*))?(.+\?)\s*(?:\*\*)?\s*$/i);
    const bold = line.match(/^\s*\*\*([^*]+)\*\*\s*$/);
    if (markdown || question || bold) {
      flush();
      heading = (markdown?.[1] ?? question?.[1] ?? bold?.[1] ?? "").trim();
    }
    lines.push(line);
  }
  flush();
  // Bound oversized sections without losing the heading or any source text.
  return sections.flatMap(section => {
    const units = [];
    for (let i = 0; i < section.content.length; i += 6000) {
      units.push({ heading: section.heading, content: section.content.slice(i, i + 6000) });
    }
    return units;
  });
}
