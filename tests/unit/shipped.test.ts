import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shippedChanges, type ShippedInput } from '../../src/engine/shipped';

const dir = 'public/station/comms-uplink/';
const originals = Object.fromEntries(
  ['boot.js', 'comms.js', 'config.js', 'station.css', 'telemetry.js', 'ui.js'].map((file) => [file, readFileSync(dir + file, 'utf8')]),
);
const seed = {
  'station.flags': JSON.stringify({ lowBandwidthComms: true, newDockingUI: false }),
  'ui.theme': 'dark',
};

function ship(edits: Record<string, string>, storage: Record<string, string> = seed): ReturnType<typeof shippedChanges> {
  const input: ShippedInput = {
    fixSites: ['storage:station.flags', 'fn:station.loadConfig'],
    originals,
    edits,
    seedStorage: seed,
    storage,
  };
  return shippedChanges(input);
}

const edit = (file: string, from: string, to: string) => {
  const source = originals[file].replace(from, to);
  expect(source, 'edit must apply to ' + file).not.toBe(originals[file]);
  return { [file]: source };
};

describe('shippedChanges', () => {
  it('ships nothing when nothing changed', () => {
    expect(ship({})).toEqual({ changes: [], masking: [], pr: { files: [], storage: [] } });
  });

  it('attributes a one-token edit to the function it is in', () => {
    const { changes, pr } = ship(edit('config.js', "config.comms.encoding = 'text';", "config.comms.encoding = 'json';"));
    expect(changes).toEqual([
      { site: 'fn:station.loadConfig', kind: 'function', size: 1, detail: 'Function changed', allowed: true, sideEffect: false },
    ]);
    expect(pr.files).toHaveLength(1);
    expect(pr.files[0].hunks.flat().filter((line) => line.kind !== ' ').map((line) => line.kind + line.text.trim())).toEqual([
      "-config.comms.encoding = 'text';",
      "+config.comms.encoding = 'json';",
    ]);
  });

  it('ignores comment-only and whitespace-only edits for grading but shows them in the diff', () => {
    const { changes, pr } = ship(edit('config.js', 'const flags =', '// read the flags\n  const flags ='));
    expect(changes).toEqual([]);
    expect(pr.files).toHaveLength(1);
  });

  it('flags code added outside station functions as a side effect', () => {
    const { changes } = ship({ 'config.js': originals['config.js'] + "\nlocalStorage.removeItem('station.flags');\n" });
    expect(changes).toEqual([
      expect.objectContaining({ site: 'file:config.js', kind: 'file', allowed: false, sideEffect: true }),
    ]);
  });

  it('marks downstream edits and new error swallowing', () => {
    const swallowed = originals['comms.js'].replace(/catch \(error\) \{[^}]*\}/, 'catch (error) {}');
    expect(swallowed).not.toBe(originals['comms.js']);
    const { changes, masking } = ship({ 'comms.js': swallowed });
    expect(changes.map((c) => [c.site, c.allowed, c.sideEffect])).toEqual([['fn:station.comms.flush', false, false]]);
    expect(masking.map((m) => [m.rule, m.site])).toEqual([['empty-catch', 'station.comms.flush']]);
  });

  it('treats CSS edits as side effects', () => {
    const css = originals['station.css'];
    const { changes } = ship({ 'station.css': css + '\n.msg { display: none; }\n' });
    expect(changes).toEqual([expect.objectContaining({ site: 'file:station.css', kind: 'css', sideEffect: true })]);
  });

  it('reports a file that no longer parses', () => {
    const { changes } = ship({ 'config.js': originals['config.js'] + '\n}}' });
    expect(changes).toEqual([expect.objectContaining({ site: 'file:config.js', detail: 'File no longer parses' })]);
  });

  it('describes storage changes leaf by leaf', () => {
    const storage = { ...seed, 'station.flags': JSON.stringify({ lowBandwidthComms: false, newDockingUI: false }) };
    const { changes, pr } = ship({}, storage);
    expect(changes).toEqual([
      { site: 'storage:station.flags', kind: 'storage', size: 1, detail: 'localStorage key changed', allowed: true, sideEffect: false },
    ]);
    expect(pr.storage).toEqual([
      { key: 'station.flags', change: 'changed', lines: [{ path: 'lowBandwidthComms', before: 'true', after: 'false' }] },
    ]);
  });

  it('counts cleared storage as side effects, except at fix sites', () => {
    const { changes, pr } = ship({}, {});
    expect(changes.map((c) => [c.site, c.allowed, c.sideEffect])).toEqual([
      ['storage:station.flags', true, false],
      ['storage:ui.theme', false, true],
    ]);
    expect(pr.storage[1].lines).toEqual([{ path: '', before: '"dark"', after: null }]);
  });
});
