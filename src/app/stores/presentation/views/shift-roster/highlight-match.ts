/** A piece of text and whether it is the part that matched the search. */
export interface HighlightPart {
  readonly text: string;
  readonly match: boolean;
}

/** Lower-cases and strips accents character by character, so the result keeps the original length. */
function fold(text: string): string {
  return [...text].map((char) => char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() || char.toLowerCase()).join('');
}

/**
 * Whether `text` contains `query`, ignoring case and accents ("jose" finds "José").
 * An empty query matches everything.
 */
export function matchesQuery(text: string, query: string): boolean {
  const needle = fold(query.trim());
  return needle === '' || fold(text).includes(needle);
}

/**
 * Splits `text` around every occurrence of `query` (ignoring case and accents) so the matches can be
 * rendered inside `<mark>`. The original characters are kept; only the matching is folded.
 */
export function highlightMatch(text: string, query: string): readonly HighlightPart[] {
  const needle = fold(query.trim());
  const haystack = fold(text);
  // Folding must not change the length, otherwise the offsets would not map back to the original text.
  if (needle === '' || haystack.length !== text.length) {
    return [{ text, match: false }];
  }
  const parts: HighlightPart[] = [];
  let cursor = 0;
  let found = haystack.indexOf(needle, cursor);
  while (found !== -1) {
    if (found > cursor) {
      parts.push({ text: text.slice(cursor, found), match: false });
    }
    parts.push({ text: text.slice(found, found + needle.length), match: true });
    cursor = found + needle.length;
    found = haystack.indexOf(needle, cursor);
  }
  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), match: false });
  }
  return parts.length === 0 ? [{ text, match: false }] : parts;
}
