// The incident page, one for every incident: /play/?incident=<id>. It loads
// that incident's manifest and original files on demand (a chunk each), puts
// the station app's root element in the page, and runs the round.
import '../ui/fonts';
import themeCss from '../ui/theme.css?inline';
import { runPuzzle } from '../engine/run';
import { finished, loadSession } from '../engine/session';
import type { PuzzleManifest } from '../engine/types';
import { loadManifest, loadSnapshot } from '../puzzles/load';
import { admit, playUrl, testBuild, today } from '../puzzles/rotation';
import { $, html, shadow } from '../ui/dom';
import { bindMenu, navHtml } from '../ui/nav';
import { spaceHtml } from '../ui/space';
import { formatClock, nextPageAt } from '../ui/stats';

/**
 * Today's incident, an incident with an open round, or one that has aired (as
 * practice). Anything in dev and e2e builds. A future incident is refused.
 */
function resolveIncident(requested: string | null) {
  return admit(requested, today(), {
    hasOpenRound: (id) => {
      const session = loadSession(id);
      return !!session && !finished(session);
    },
    anything: testBuild(),
  });
}

/** The station app's root (<main id="…">) in #oopsie, the light DOM that Elements inspects, after its HTML comment. */
function mountStationRoot(manifest: PuzzleManifest) {
  const root = document.createElement('main');
  root.id = manifest.app.rootId;
  const comment = manifest.app.comment ? [document.createComment(' ' + manifest.app.comment + ' ')] : [];
  document.getElementById('oopsie')!.replaceChildren(...comment, root);
  document.title = 'Station Localhost: ' + manifest.module;
}

/** A future incident, in a production build. */
function refuse() {
  const root = shadow(document.getElementById('oopsie')!, themeCss);
  root.innerHTML = html`
    <div class="app splash-app">
      ${spaceHtml()}
      ${navHtml()}
      <main class="splash">
        <h1 class="panel-title">This page hasn’t landed yet.</h1>
        <p class="howto">Next page in <span class="mono" data-countdown></span>.</p>
        <a class="btn btn-primary btn-lg" href="/#/station">Back to the station</a>
      </main>
    </div>`.value;
  bindMenu($(root, '.app'), [], () => {});
  const countdown = $(root, '[data-countdown]');
  const tick = () => (countdown.textContent = formatClock(nextPageAt(Date.now()) - Date.now()));
  tick();
  setInterval(tick, 1000);
}

async function main() {
  const requested = new URL(location.href).searchParams.get('incident');
  const { id, refused } = resolveIncident(requested);
  if (id !== requested) {
    // No incident named, or an unknown one: today's. The ground station reads the incident from this URL.
    location.replace(playUrl(id));
    return;
  }
  if (refused) return refuse();
  const [manifest, snapshot] = await Promise.all([loadManifest(id), loadSnapshot(id)]);
  mountStationRoot(manifest);
  const running = runPuzzle(manifest, snapshot);
  if (testBuild()) {
    // Test hook for the automated harness. Not in production builds.
    running.then((puzzle) => {
      (window as unknown as { __oopsie: unknown }).__oopsie = puzzle;
    });
  }
}

void main();
