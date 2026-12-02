// The catalogue lint: every incident, checked in Node in seconds, found by file
// name (nothing lists them). It grades each fix path in manifest.verify
// statically, the same way the grader would after a deploy, and holds incidents
// to the house rules: complete files, a reference fix of exactly referenceFixSize
// tokens, five hints, a quiet console, station code that never writes storage,
// and a meta with no answers in it. The duck's voice and Show me targets are in
// hints.test.ts; the calendar is in rotation.test.ts.
import { describe, expect, it } from 'vitest';
import { extractFunctions } from '../../src/engine/extract';
import { editedFiles, isConsoleAction, isFileAction, storedAfter } from '../../src/engine/fixpaths';
import { classify, sizeLimit } from '../../src/engine/grade';
import { shippedChanges } from '../../src/engine/shipped';
import type { FixPath, IncidentMeta, PuzzleManifest, StationModule } from '../../src/engine/types';

const manifests = import.meta.glob<PuzzleManifest>('../../src/puzzles/*/manifest.ts', { eager: true, import: 'manifest' });
const metas = import.meta.glob<IncidentMeta>('../../src/puzzles/*/meta.ts', { eager: true, import: 'meta' });
const snapshots = import.meta.glob<Record<string, string>>('../../src/puzzles/*/files.json', { eager: true, import: 'files' });
const grounds = import.meta.glob<string>('../../public/ground/*.js', { eager: true, query: '?raw', import: 'default' });

const folderOf = (path: string) => path.split('/').at(-2)!;
const incidents = Object.entries(manifests).map(([path, manifest]) => {
  const id = folderOf(path);
  return {
    id,
    manifest,
    meta: metas[path.replace(/manifest\.ts$/, 'meta.ts')],
    files: snapshots[path.replace(/manifest\.ts$/, 'files.json')] ?? {},
    ground: grounds['../../public/ground/' + id + '.js'],
  };
});

const META_FIELDS = ['id', 'number', 'date', 'sev', 'module', 'stationModule', 'title', 'failure', 'page', 'captions'];
const REQUIRED_META = META_FIELDS.filter((field) => field !== 'date');
const MODULES: StationModule[] = ['life', 'water', 'nav', 'comms', 'power', 'airlock', 'crew', 'cargo'];
/** The cast's Console colors (no yellow, the duck's; no orange, which means warnings). */
const CAST: Record<string, string> = {
  MCC: '#6FD3FF',
  'CMDR RUIZ': '#FF8A8A',
  kip: '#C3B1FF',
  'DR OSEI': '#7FE0D0',
  'ENG TOLL': '#9FB3D9',
};

/** What the grader would make of a fix path, from the originals and the seed: no browser, no checks. */
function gradeStatically(manifest: PuzzleManifest, files: Record<string, string>, path: FixPath) {
  const shipped = shippedChanges({
    fixSites: manifest.fixSites,
    originals: files,
    edits: editedFiles(files, path),
    seedStorage: manifest.seedStorage,
    storage: storedAfter(manifest.seedStorage, path),
  });
  const size = shipped.changes.reduce((sum, change) => sum + change.size, 0);
  const sites = shipped.changes.map((change) => change.site).sort();
  const { quality, reasons } = classify({
    testsPassed: true,
    sideEffects: shipped.changes.filter((c) => c.sideEffect).length,
    downstream: shipped.changes.filter((c) => !c.allowed && c.kind === 'function').length,
    masking: shipped.masking.length,
    fixSize: size,
    referenceFixSize: manifest.referenceFixSize,
  });
  return { ...shipped, size, sites, quality, reasons };
}

it('finds the incidents, each with a meta', () => {
  expect(incidents.length).toBeGreaterThan(0);
  for (const { id, meta } of incidents) expect(meta, id + ' has no meta.ts').toBeDefined();
});

describe.each(incidents.map((incident) => [incident.id, incident] as const))('%s', (id, { manifest, meta, files, ground }) => {
  it('is named the same everywhere: folder, meta, manifest and Earth’s handler file', () => {
    expect(meta.id).toBe(id);
    expect(manifest.id).toBe(id);
    expect(manifest.folder).toBe(id);
    expect(ground, `public/ground/${id}.js`).toBeDefined();
    expect(ground).toContain(`ground.incident('${id}'`);
  });

  it('has a meta with only the home page’s fields, and the manifest spreads it', () => {
    expect(Object.keys(meta).filter((key) => !META_FIELDS.includes(key)), 'fields a meta may not have (answers belong in the manifest)').toEqual([]);
    for (const field of REQUIRED_META) expect(meta, field).toHaveProperty(field);
    expect(Number.isInteger(meta.number) && meta.number >= 142).toBe(true);
    if (meta.date !== undefined) expect(meta.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(meta.sev).toMatch(/^SEV-[1-4]$/);
    expect(MODULES).toContain(meta.stationModule);
    for (const text of [meta.title, meta.failure, meta.module, meta.captions.repaired, meta.captions.mitigated, ...Object.values(meta.page)]) {
      expect(typeof text === 'string' && text.trim().length > 0, JSON.stringify(text)).toBe(true);
    }
    for (const field of META_FIELDS) expect(manifest[field as keyof IncidentMeta], field).toEqual(meta[field as keyof IncidentMeta]);
  });

  it('lists exactly its station files, and its app’s root is styled by id', () => {
    expect(manifest.scripts.every((file) => file.endsWith('.js'))).toBe(true);
    expect(manifest.stylesheets.every((file) => file.endsWith('.css'))).toBe(true);
    expect([...manifest.scripts, ...manifest.stylesheets].sort()).toEqual(Object.keys(files).sort());
    expect(manifest.app.rootId).toMatch(/^[a-z][a-z0-9-]*$/);
    expect(manifest.app.name.trim()).not.toBe('');
    const css = manifest.stylesheets.map((file) => files[file]).join('\n');
    expect(css).toContain('#' + manifest.app.rootId);
  });

  it('has fix sites that exist', () => {
    const functions = Object.entries(files)
      .filter(([file]) => file.endsWith('.js'))
      .flatMap(([, source]) => Object.keys(extractFunctions(source)));
    expect(manifest.fixSites.length).toBeGreaterThan(0);
    for (const site of manifest.fixSites) {
      if (site.startsWith('fn:')) expect(functions, site).toContain(site.slice(3));
      else if (site.startsWith('storage:')) expect(Object.keys(manifest.seedStorage), site).toContain(site.slice(8));
      else if (site.startsWith('file:')) expect(Object.keys(files), site).toContain(site.slice(5));
      else throw new Error('Unknown fix site: ' + site);
    }
  });

  it('has a Principal fix that grades Clean at exactly referenceFixSize tokens', () => {
    const { reference } = manifest.verify;
    expect(reference.expect).toBe('clean');
    expect(reference.actions.some(isConsoleAction), 'a console fix never ships').toBe(false);
    const graded = gradeStatically(manifest, files, reference);
    expect(graded.changes.filter((c) => !c.allowed).map((c) => c.site), 'changes outside the fix sites').toEqual([]);
    expect(graded.masking).toEqual([]);
    expect(graded.size, 'set referenceFixSize to what the grader measures').toBe(manifest.referenceFixSize);
    expect(graded.quality).toBe('clean');
    if (reference.sites) expect(graded.sites).toEqual(reference.sites);
  });

  it('grades every other Clean fix Clean', () => {
    for (const path of manifest.verify.clean ?? []) {
      expect(path.expect, path.name).toBe('clean');
      const graded = gradeStatically(manifest, files, path);
      expect(graded.changes.filter((c) => !c.allowed).map((c) => c.site), path.name).toEqual([]);
      expect(graded.masking, path.name).toEqual([]);
      expect(graded.size, path.name).toBeLessThanOrEqual(sizeLimit(manifest.referenceFixSize));
      if (path.sites) expect(graded.sites, path.name).toEqual(path.sites);
    }
  });

  it('has a tempting patch whose failing checks are real checks', () => {
    const { tempting } = manifest.verify;
    expect(tempting.expect).toBe('mitigated');
    expect(tempting.failed?.length, 'list the checks it fails').toBeGreaterThan(0);
    const names = manifest.hiddenTests.map((test) => test.name);
    for (const name of tempting.failed!) expect(names).toContain(name);
    gradeStatically(manifest, files, tempting); // its edits apply
  });

  it('has a heavy-handed fix that grades Fixed, for the reasons it declares', () => {
    const { heavy } = manifest.verify;
    expect(heavy.expect).toBe('fixed');
    const graded = gradeStatically(manifest, files, heavy);
    expect(graded.quality, 'a side effect, a downstream patch, masking or an oversize fix').toBe('fixed');
    expect(heavy.reasons?.length, 'declare the grader’s reasons').toBeGreaterThan(0);
    expect(graded.reasons.length).toBe(heavy.reasons!.length);
    for (const reason of heavy.reasons!) expect(graded.reasons.some((r) => reason.test(r)), `${reason} in ${graded.reasons.join(' | ')}`).toBe(true);
    if (heavy.sites) expect(graded.sites).toEqual(heavy.sites);
  });

  it('names every fix path once, and edits only station files', () => {
    const paths = [manifest.verify.reference, ...(manifest.verify.clean ?? []), manifest.verify.tempting, manifest.verify.heavy];
    expect(new Set(paths.map((p) => p.name)).size).toBe(paths.length);
    for (const path of paths) {
      for (const action of path.actions.filter(isFileAction)) expect(Object.keys(files), path.name).toContain(action.edit);
    }
  });

  it('has five hints on the ladder: a nudge, then four with a Show me, Network ones at Earth’s routes', () => {
    expect(manifest.hints).toHaveLength(5);
    expect(manifest.hints[0].show, 'hint 1 is a nudge, with no Show me').toBeUndefined();
    // Earth's routes, from their keys ('GET /api/cargo/orders/:id'); a :param matches one path segment.
    const routes = [...ground.matchAll(/['"`](?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) (\/[^'"`\s]*)['"`]/g)].map(
      ([, path]) => new RegExp('^' + path.split('/').map((part) => (part.startsWith(':') ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/') + '$'),
    );
    for (const hint of manifest.hints.slice(1)) {
      expect(hint.show, hint.text).toBeDefined();
      if (hint.show?.panel === 'network') {
        const request = hint.show.request;
        expect(routes.some((route) => route.test(request)), `${request} is a route in public/ground/${id}.js`).toBe(true);
      }
    }
  });

  it('has station code that never writes storage and keeps the Console to its clues', () => {
    for (const [file, source] of Object.entries(files)) {
      if (!file.endsWith('.js')) continue;
      expect(source, file + ': station code never writes localStorage (the grader would count it as the player’s change)').not.toMatch(
        /\blocalStorage\s*\.\s*(setItem|removeItem|clear)\b/,
      );
      expect(source, file + ': sessionStorage belongs to the game').not.toMatch(/\bsessionStorage\b/);
      expect(source, file + ': no cookies (Application shows only localStorage)').not.toMatch(/\bdocument\s*\.\s*cookie\b/);
      expect(source, file + ': no IndexedDB in station code').not.toMatch(/\bindexedDB\b/);
      expect(source, file + ': the Console is for the story and the clues: use console.warn or console.error').not.toMatch(
        /\bconsole\s*\.\s*(log|info|debug)\b/,
      );
      if (/\bconsole\s*\.\s*warn\b/.test(source)) expect(manifest.clues.map((c) => c.level), file + ' warns: list the warning in clues').toContain('warn');
      if (/\bconsole\s*\.\s*error\b/.test(source)) expect(manifest.clues.map((c) => c.level), file + ' logs errors: list them in clues').toContain('error');
    }
    for (const clue of manifest.clues) {
      expect(['warn', 'error']).toContain(clue.level);
      expect(clue.text).toBeInstanceOf(RegExp);
    }
  });

  it('has three hidden checks with their own names', () => {
    expect(manifest.hiddenTests).toHaveLength(3);
    expect(new Set(manifest.hiddenTests.map((t) => t.name)).size).toBe(3);
  });

  it('tells its story in three or four lines, in the cast’s voices and colors', () => {
    expect(manifest.story.length).toBeGreaterThanOrEqual(3);
    expect(manifest.story.length).toBeLessThanOrEqual(4);
    let last = 0;
    for (const line of manifest.story) {
      const who = Object.keys(CAST).find((name) => line.who.startsWith(name + ' '));
      expect(who, line.who + ' is one of ' + Object.keys(CAST).join(', ')).toBeDefined();
      expect(line.who).toMatch(/ \d\d:\d\d:\d\d$/);
      expect(line.color, line.who).toBe(CAST[who!]);
      expect(line.afterMs).toBeGreaterThan(last);
      last = line.afterMs;
    }
  });
});
