// Measures how big a change is, in JavaScript tokens, ignoring whitespace and
// comments. Replacing 'text' with 'json' is 1. Rewriting a function body is many.
import { tokenizer } from 'acorn';

export function tokenize(source: string): string[] {
  try {
    const tokens: string[] = [];
    for (const token of tokenizer(source, { ecmaVersion: 'latest' })) {
      tokens.push(source.slice(token.start, token.end));
    }
    return tokens;
  } catch {
    // Not valid JS on its own (e.g. a fragment): fall back to words and symbols.
    return source.split(/(\s+|[^\w$])/).filter((part) => part && !/^\s+$/.test(part));
  }
}

/** Number of tokens changed: max(tokens removed, tokens added), using a longest common subsequence. */
export function editSize(before: string[], after: string[]): number {
  const row = new Array<number>(after.length + 1).fill(0);
  for (let i = 1; i <= before.length; i++) {
    let diagonal = 0;
    for (let j = 1; j <= after.length; j++) {
      const above = row[j];
      row[j] = before[i - 1] === after[j - 1] ? diagonal + 1 : Math.max(row[j], row[j - 1]);
      diagonal = above;
    }
  }
  const common = row[after.length];
  return Math.max(before.length - common, after.length - common);
}

export function sourceChangeSize(before: string, after: string): number {
  return editSize(tokenize(before), tokenize(after));
}
