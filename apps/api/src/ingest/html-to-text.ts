// Turns the simple HTML job boards send (paragraphs, lists, bold, headings,
// the odd table) into plain text: fewer tokens for Claude and nothing to
// sanitize later. It's a handful of regexes, not an HTML parser, which is
// enough for this markup and avoids a dependency.

// Tags that start or end a line.
const BLOCK_TAG =
  /<\/?(p|div|h[1-6]|ul|ol|li|tr|table|blockquote|figure)\b[^>]*>/gi;

// A Map, not an object: `&constructor;` must not find Object's own members.
const NAMED_ENTITIES = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', ' '],
]);

export function htmlToText(html: string): string {
  return (
    html
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      // A line break in the HTML source is just a space. Only tags break lines.
      .replace(/\s+/g, ' ')
      .replace(/<li\b[^>]*>/gi, '\n- ')
      .replace(/<br\b[^>]*>/gi, '\n')
      .replace(BLOCK_TAG, '\n')
      .replace(/<\/(td|th)\s*>/gi, ' ')
      // Whatever tags are left. A "<" that isn't followed by a letter is text,
      // like "latency < 100 ms".
      .replace(/<\/?[a-z][^>]*>/gi, '')
      // After the tags are gone, so "&lt;b&gt;" ends up as the text "<b>".
      // One pass, so "&amp;lt;" becomes "&lt;" and stops there.
      .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity)
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      // "-" alone is an empty list item.
      .filter((line) => line !== '' && line !== '-')
      .join('\n')
  );
}

function decodeEntity(entity: string, name: string): string {
  if (!name.startsWith('#')) {
    return NAMED_ENTITIES.get(name.toLowerCase()) ?? entity;
  }
  const isHex = name[1] === 'x' || name[1] === 'X';
  const code = Number.parseInt(name.slice(isHex ? 2 : 1), isHex ? 16 : 10);
  // Not a real character: leave the text as it was.
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
}
