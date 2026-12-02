// Loads one incident's manifest and original files, on demand: each is its own
// chunk, so a page only downloads the incident it shows. Found by file name, like
// the metas (rotation.ts), so adding an incident needs no edit here.
import type { Snapshot } from '../engine/run';
import type { PuzzleManifest } from '../engine/types';

const manifests = import.meta.glob<PuzzleManifest>('./*/manifest.ts', { import: 'manifest' });
// Written by scripts/snapshot.mjs before every dev, build and test run.
const snapshots = import.meta.glob<Snapshot>('./*/files.json', { import: 'default' });

export async function loadManifest(id: string): Promise<PuzzleManifest> {
  const load = manifests['./' + id + '/manifest.ts'];
  if (!load) throw new Error('No incident called ' + id);
  return load();
}

export async function loadSnapshot(id: string): Promise<Snapshot> {
  const load = snapshots['./' + id + '/files.json'];
  if (!load) throw new Error('No station files for ' + id + ': run npm run snapshot');
  return load();
}
