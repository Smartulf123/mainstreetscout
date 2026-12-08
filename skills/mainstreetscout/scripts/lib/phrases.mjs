// @ts-check

const QUOTE_RADIUS = 40;

/** @param {string} text */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Case-insensitive whole-phrase matches, with a short quote around each first hit.
 * @param {string} text
 * @param {string[]} phrases
 * @returns {{ phrase: string, quote: string }[]}
 */
export function findPhrases(text, phrases) {
  const source = text ?? '';
  /** @type {{ phrase: string, quote: string }[]} */
  const hits = [];
  for (const phrase of phrases) {
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(phrase)}(?![\\p{L}\\p{N}])`,
      'iu',
    );
    const match = pattern.exec(source);
    if (match) hits.push({ phrase, quote: quoteAround(source, match.index, match[0].length) });
  }
  return hits;
}

/**
 * @param {string} text
 * @param {number} start
 * @param {number} length
 */
export function quoteAround(text, start, length) {
  let from = Math.max(0, start - QUOTE_RADIUS);
  let to = Math.min(text.length, start + length + QUOTE_RADIUS);
  if (from > 0) {
    const space = text.indexOf(' ', from);
    if (space !== -1 && space < start) from = space + 1;
  }
  if (to < text.length) {
    const space = text.lastIndexOf(' ', to);
    if (space > start + length) to = space;
  }
  return text.slice(from, to).replace(/\s+/g, ' ').trim();
}
