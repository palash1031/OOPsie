// Applies an incident's fix paths (manifest.verify) to plain text and data, with
// no browser: the catalogue lint uses it to grade each path statically, and the
// browser spec to work out what to save. Pure, and strict: an edit whose `find`
// isn't in the file exactly once throws, so a stale fix path fails loudly.
import type { FixAction, FixPath } from './types';

type FileAction = Extract<FixAction, { edit: string }>;
type StorageAction = Extract<FixAction, { storage: string }> | Extract<FixAction, { clearStorage: true }>;

export const isFileAction = (action: FixAction): action is FileAction => 'edit' in action;
export const isStorageAction = (action: FixAction): action is StorageAction => 'storage' in action || 'clearStorage' in action;
export const isConsoleAction = (action: FixAction): action is Extract<FixAction, { console: string }> => 'console' in action;

const count = (text: string, part: string) => (part ? text.split(part).length - 1 : 0);

/** One file edit. */
export function applyEdit(source: string, action: FileAction): string {
  if ('append' in action) return source + (source.endsWith('\n') ? '' : '\n') + action.append + (action.append.endsWith('\n') ? '' : '\n');
  const found = count(source, action.find);
  if (found !== 1) throw new Error(`${action.edit}: expected to find ${JSON.stringify(action.find)} exactly once, found it ${found} times`);
  return source.replace(action.find, () => action.replace);
}

/** The path's file edits, applied to the originals: the new text of every file it changes. */
export function editedFiles(originals: Record<string, string>, path: Pick<FixPath, 'actions'>): Record<string, string> {
  const edited: Record<string, string> = {};
  for (const action of path.actions.filter(isFileAction)) {
    const current = edited[action.edit] ?? originals[action.edit];
    if (current === undefined) throw new Error(`No station file called ${action.edit}`);
    edited[action.edit] = applyEdit(current, action);
  }
  return edited;
}

/** Sets one leaf of a JSON value, by path ("a.b.0.c"), and returns the new JSON text. */
export function setJsonLeaf(raw: string, path: string, value: unknown): string {
  const data = JSON.parse(raw);
  const keys = path.split('.');
  let node = data;
  for (const key of keys.slice(0, -1)) {
    if (node === null || typeof node !== 'object' || !(key in node)) throw new Error(`No ${path} in ${raw}`);
    node = node[key];
  }
  const last = keys[keys.length - 1];
  if (node === null || typeof node !== 'object' || !(last in node)) throw new Error(`No ${path} in ${raw}`);
  node[last] = value;
  return JSON.stringify(data);
}

/** One storage action, applied to a copy of localStorage's contents. */
export function applyStorage(storage: Record<string, string>, action: StorageAction): Record<string, string> {
  if ('clearStorage' in action) return {};
  const next = { ...storage };
  if ('json' in action) {
    if (next[action.storage] === undefined) throw new Error(`No ${action.storage} in localStorage`);
    next[action.storage] = setJsonLeaf(next[action.storage], action.json, action.value);
  } else if (action.set === null) delete next[action.storage];
  else next[action.storage] = action.set;
  return next;
}

/** localStorage after the path's storage actions, starting from `storage` (the seed, for a fresh round). */
export function storedAfter(storage: Record<string, string>, path: Pick<FixPath, 'actions'>): Record<string, string> {
  return path.actions.filter(isStorageAction).reduce(applyStorage, storage);
}
