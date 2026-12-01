// Compares plain data (config objects, localStorage) and lists what changed.
import { sourceChangeSize } from './tokens';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Paths of every leaf that differs, e.g. ["comms.encoding"]. Handles Infinity and NaN. */
export function diffValues(before: unknown, after: unknown, path = ''): string[] {
  if (Object.is(before, after)) return [];
  const join = (key: string | number) => (path ? path + '.' + key : String(key));
  if (isPlainObject(before) && isPlainObject(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].flatMap((key) => diffValues(before[key], after[key], join(key)));
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    const length = Math.max(before.length, after.length);
    return Array.from({ length }, (_, i) => diffValues(before[i], after[i], join(i))).flat();
  }
  return [path || '(root)'];
}

export interface StorageChange {
  key: string;
  change: 'added' | 'removed' | 'changed';
  size: number;
}

export function diffStorage(expected: Record<string, string>, actual: Record<string, string>): StorageChange[] {
  const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
  const changes: StorageChange[] = [];
  for (const key of [...keys].sort()) {
    const was = expected[key];
    const now = actual[key];
    if (was === now) continue;
    if (was === undefined) changes.push({ key, change: 'added', size: 1 });
    else if (now === undefined) changes.push({ key, change: 'removed', size: 1 });
    else changes.push({ key, change: 'changed', size: Math.max(1, sourceChangeSize(was, now)) });
  }
  return changes;
}
