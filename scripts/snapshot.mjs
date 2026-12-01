// Build step: copies each incident's original station files into
// src/puzzles/<incident>/files.json. The editor shows these as the originals,
// and the grader diffs the player's saved edits against them.
// Also checks that no station function is defined in two files.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { extractFunctions } from '../src/engine/extract.ts';

const stationRoot = 'public/station';

for (const puzzle of readdirSync(stationRoot)) {
  const dir = join(stationRoot, puzzle);
  const files = {};
  const seen = new Map();
  for (const file of readdirSync(dir).filter((name) => /\.(js|css)$/.test(name)).sort()) {
    const source = readFileSync(join(dir, file), 'utf8');
    files[file] = source;
    if (!file.endsWith('.js')) continue;
    for (const path of Object.keys(extractFunctions(source))) {
      if (seen.has(path)) throw new Error(`${puzzle}: ${path} is defined in both ${seen.get(path)} and ${file}`);
      seen.set(path, file);
    }
  }
  const outDir = join('src/puzzles', puzzle);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'files.json'), JSON.stringify({ puzzle, files }, null, 2) + '\n');
  console.log(`snapshot: ${Object.keys(files).length} files for ${puzzle}`);
}
