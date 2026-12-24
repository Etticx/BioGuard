export type Language = 'en' | 'ms';
export type Values = Record<string, string | number>;
export type Dictionary = Record<string, string>;

const slot = /\{(\w+)\}/g;
export const fill = (text: string, values?: Values) => values ? text.replace(slot, (whole, name) => name in values ? String(values[name]) : whole) : text;

/** Looks up English text. Sentences that already contain their values, such as saved messages
 * and server replies, are matched against the entries that have {placeholders}. */
export function createLookup(dictionary: Dictionary) {
  // Fixed words of an entry. Very short entries, such as "Due {date}", would also match unrelated sentences.
  const size = (key: string) => key.replace(slot, '').length;
  const patterns = Object.entries(dictionary).filter(([key]) => /\{\w+\}/.test(key) && size(key) >= 12).sort(([a], [b]) => size(b) - size(a)).map(([key, text]) => {
    const names: string[] = [];
    const source = key.split(slot).map((part, index) => {
      if (index % 2) { names.push(part); return '(.+?)'; }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    return { match: new RegExp(`^${source}$`, 's'), names, text };
  });
  return function lookup(english: string, values?: Values): string {
    if (Object.hasOwn(dictionary, english)) return fill(dictionary[english], values);
    for (const { match, names, text } of patterns) {
      const found = match.exec(english);
      if (found) return fill(text, Object.fromEntries(names.map((name, index) => {
        const value = found[index + 1];
        return [name, Object.hasOwn(dictionary, value) ? dictionary[value] : value];
      })));
    }
    return fill(english, values);
  };
}
