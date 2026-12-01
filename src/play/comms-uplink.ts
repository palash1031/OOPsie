import '../ui/fonts';
import { runPuzzle } from '../engine/run';
import snapshot from '../puzzles/comms-uplink/files.json';
import { manifest } from '../puzzles/comms-uplink/manifest';

const running = runPuzzle(manifest, snapshot);

if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') {
  // Test hook for the automated harness. Not in production builds.
  running.then((puzzle) => {
    (window as unknown as { __oopsie: unknown }).__oopsie = puzzle;
  });
}
