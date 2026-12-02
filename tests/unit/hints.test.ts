// Checks every incident's duck hints against the format in src/engine/types.ts
// (Hint, HintTarget): the duck's voice, plain text, unique lines, and "Show me"
// targets that exist. A typo in a target would otherwise just open the wrong
// place, quietly.
import { describe, expect, it } from 'vitest';
import { functionSpans } from '../../src/engine/extract';
import type { PuzzleManifest } from '../../src/engine/types';

const manifests = import.meta.glob<PuzzleManifest>('../../src/puzzles/*/manifest.ts', { eager: true, import: 'manifest' });
const snapshots = import.meta.glob<Record<string, string>>('../../src/puzzles/*/files.json', { eager: true, import: 'files' });

const incidents = Object.entries(manifests).map(([path, manifest]) => ({
  manifest,
  files: snapshots[path.replace(/manifest\.ts$/, 'files.json')] ?? {},
}));

it('finds the incidents', () => {
  expect(incidents.length).toBeGreaterThan(0);
});

describe.each(incidents.map(({ manifest, files }) => [manifest.id, manifest, files] as const))('%s hints', (_id, manifest, files) => {
  it('has hints, each in the duck’s voice, plain text, and said once', () => {
    expect(manifest.hints.length).toBeGreaterThan(0);
    for (const hint of manifest.hints) {
      expect(hint.text, hint.text).toMatch(/^Quack\. \S/);
      // Shown and logged as is: no HTML, Markdown links or code ticks.
      expect(hint.text, hint.text).not.toMatch(/[<`]|\]\(/);
    }
    // A restored bubble finds its hint (and its Show me) by the text.
    expect(new Set(manifest.hints.map((hint) => hint.text)).size).toBe(manifest.hints.length);
  });

  it('points every Show me at something that exists', () => {
    for (const { text, show } of manifest.hints) {
      if (!show) continue;
      if (show.panel === 'network') expect(show.request, text).toMatch(/^\//);
      if (show.panel === 'sources') {
        expect(Object.keys(files), text).toContain(show.file);
        if (show.fn) expect(functionSpans(files[show.file]).map((span) => span.path), text).toContain(show.fn);
      }
      if (show.panel === 'application' && show.key) expect(Object.keys(manifest.seedStorage), text).toContain(show.key);
    }
  });

  it('ends on a near-answer that points at a fix site', () => {
    const last = manifest.hints[manifest.hints.length - 1];
    expect(last.show, 'the last hint needs a Show me').toBeDefined();
    const show = last.show!;
    const sites =
      show.panel === 'application' && show.key
        ? ['storage:' + show.key]
        : show.panel === 'sources'
          ? show.fn
            ? ['fn:' + show.fn]
            : ['file:' + show.file, ...(show.file.endsWith('.js') ? functionSpans(files[show.file]) : []).map((span) => 'fn:' + span.path)]
          : [];
    expect(sites.some((site) => manifest.fixSites.includes(site)), 'fix sites: ' + manifest.fixSites.join(', ')).toBe(true);
  });
});
