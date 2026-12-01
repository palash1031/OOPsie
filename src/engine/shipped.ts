// What a PR ships: the player's saved file edits plus their changes to stored
// data. Pure, so the same PR always gets the same list of changes.
import { diffStorage, diffValues } from './diff';
import { extractFunctions, outsideFunctions } from './extract';
import { newMaskingFindings, type LintFinding } from './lint';
import { lineDiff } from './linediff';
import { sourceChangeSize, tokenize } from './tokens';
import type { Change, FileDiff, StorageDiff } from './types';

export interface ShippedInput {
  fixSites: string[];
  /** Original file contents, by file name. */
  originals: Record<string, string>;
  /** Saved edits, by file name. */
  edits: Record<string, string>;
  seedStorage: Record<string, string>;
  /** localStorage at deploy time. */
  storage: Record<string, string>;
}

export interface Shipped {
  changes: Change[];
  masking: LintFinding[];
  pr: { files: FileDiff[]; storage: StorageDiff[] };
}

const valueAt = (object: unknown, path: string) =>
  path.split('.').reduce<any>((current, key) => (current == null ? undefined : current[key]), object);
const asJson = (value: unknown) => (value === undefined ? null : JSON.stringify(value));

function storageLines(was: string | undefined, now: string | undefined): StorageDiff['lines'] {
  if (was !== undefined && now !== undefined) {
    try {
      const before = JSON.parse(was);
      const after = JSON.parse(now);
      const paths = diffValues(before, after);
      if (paths.length && !paths.includes('(root)')) {
        return paths.map((path) => ({ path, before: asJson(valueAt(before, path)), after: asJson(valueAt(after, path)) }));
      }
    } catch {
      // not JSON: show the raw strings
    }
  }
  return [{ path: '', before: was === undefined ? null : JSON.stringify(was), after: now === undefined ? null : JSON.stringify(now) }];
}

export function shippedChanges(input: ShippedInput): Shipped {
  const changes: Change[] = [];
  const masking: LintFinding[] = [];
  const files: FileDiff[] = [];
  const add = (change: Omit<Change, 'allowed' | 'sideEffect'>) => {
    const allowed = input.fixSites.includes(change.site);
    changes.push({ ...change, allowed, sideEffect: !allowed && change.kind !== 'function' });
  };

  for (const [file, original] of Object.entries(input.originals)) {
    const edited = input.edits[file];
    if (edited === undefined || edited === original) continue;
    const hunks = lineDiff(original, edited);
    if (hunks.length) files.push({ file, hunks });

    if (file.endsWith('.css')) {
      const size = sourceChangeSize(original, edited);
      if (size > 0) add({ site: 'file:' + file, kind: 'css', size, detail: 'Stylesheet changed' });
      continue;
    }

    let after: Record<string, string>;
    try {
      after = extractFunctions(edited);
    } catch {
      add({ site: 'file:' + file, kind: 'file', size: sourceChangeSize(original, edited), detail: 'File no longer parses' });
      continue;
    }
    const before = extractFunctions(original);
    const paths = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    for (const path of paths) {
      const was = before[path];
      const now = after[path];
      if (was === now) continue;
      const size = now === undefined ? tokenize(was).length : was === undefined ? tokenize(now).length : sourceChangeSize(was, now);
      if (size === 0) continue; // whitespace or comments only
      add({
        site: 'fn:' + path,
        kind: 'function',
        size,
        detail: now === undefined ? 'Function removed' : was === undefined ? 'Function added' : 'Function changed',
      });
      if (now !== undefined) masking.push(...newMaskingFindings(was ?? '', now).map((finding) => ({ ...finding, site: path })));
    }

    const outsideBefore = outsideFunctions(original);
    const outsideAfter = outsideFunctions(edited);
    const outsideSize = sourceChangeSize(outsideBefore, outsideAfter);
    if (outsideSize > 0) {
      add({ site: 'file:' + file, kind: 'file', size: outsideSize, detail: 'Code outside station functions changed' });
      masking.push(...newMaskingFindings(outsideBefore, outsideAfter).map((finding) => ({ ...finding, site: file })));
    }
  }

  const storage: StorageDiff[] = [];
  for (const change of diffStorage(input.seedStorage, input.storage)) {
    add({ site: 'storage:' + change.key, kind: 'storage', size: change.size, detail: 'localStorage key ' + change.change });
    storage.push({ key: change.key, change: change.change, lines: storageLines(input.seedStorage[change.key], input.storage[change.key]) });
  }

  return { changes, masking, pr: { files, storage } };
}
