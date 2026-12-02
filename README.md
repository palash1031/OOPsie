# OOPsie

**[Play today's incident at oopsie-daily.netlify.app →](https://oopsie-daily.netlify.app/)**
Free, no sign-up, in a desktop browser.

<p>
  <img src=".github/media/station-alarm.png" width="49%" alt="The station as the page lands: the alarm is up, Incident #142 reads Messages to Earth are stuck on Sending, and the Comms module glows red.">
  <img src=".github/media/incident.png" width="49%" alt="The incident screen: the broken Comms module on the left, the in-game DevTools Console on the right with the failed uplink requests, and the duck's first tip.">
</p>

A daily debugging game. Something on Station Localhost breaks every day. You
investigate with DevTools (built into the game, or your browser's own), fix the
station's code or data, open a PR, and get ranked from Intern to Principal on
how clean your fix was and how fast you shipped it. Give up, and you're Fired.

This repo holds one playable incident (#142, Comms) with the full game around it:
the splash, the station and its alarm, the incident screen with a code editor,
the deploy, the PR review, the debrief, and your duty record.

## Play it

Play it in a desktop browser at **[oopsie-daily.netlify.app](https://oopsie-daily.netlify.app/)**. The game is built and tested in Chrome.

To run it yourself, you need [Node.js](https://nodejs.org) 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open http://localhost:5199/ and click **Report for duty**. Use `localhost`, not an IP address: the game runs on a service worker, which browsers only allow on localhost or HTTPS.

Stuck? **Ask the duck** for a hint. Hints go from a nudge to a near-answer, and most have a **Show me** button that jumps to the place they mention. Each hint adds a minute to your time.

> **Spoiler warning:** the "Under the hood" section below, `src/puzzles/` and `tests/` all give away the answer. Play first.

## How a round plays

1. **Splash** (`/`): the title, a one-line how-to, **Report for duty**, and your duty record (streak, uptime, usual rank, last 30 shifts).
2. **The station** (`/#/station`): the 3D station, all green. After a beat the page lands: alarm, red tint, the failing module pulses. **Copy that** (or clicking the module) starts the clock.
3. **The incident** (`/play/comms-uplink/`): the broken module on the left, the in-game DevTools on the right, the duck, and **Open PR** in the bottom bar.
   - Investigate in the in-game DevTools (or your browser's own, which still work). The crew talks in the Console; `duck()` works there too.
   - Fix by editing files in Sources (⌘S saves and restarts the station) or stored data in Application. As in VS Code, the gutter marks every line that differs from the original; click a mark to see the change inline and revert it.
   - The module heals the moment the symptom is gone, whatever made it go away.
4. **Open PR** deploys: the station restarts from your saved files and stored data only, then hidden checks run. Console patches, page edits and Styles pane rules don't survive the restart, so they grade as **Mitigated**.
5. **PR review**: the checks, a real diff of what shipped, the reviewer's comments, and your grade.
6. **Debrief**: where you landed on the quality × time matrix, the Principal fix, the trail through DevTools, share text, streak, and the countdown to the next page (09:00 local).

**Close as won't fix** ends a round unresolved: you're ranked **Fired**, the streak resets, and the debrief still shows the Principal fix. After today's result, **Practice run** replays the incident without recording it.

Once today's PR has shipped (Clean, Fixed or Mitigated), click any module on the station, its hull or its card, to focus it. The station turns and zooms so the module sits on the left, the other cards dim, and a short read pops in beside it: what it does, who looks after it, two numbers, a fun fact and how it's doing today. Click another module to turn to it. Escape, ×, or a click anywhere else turns the station back to where you had it; a drag hands it straight back to you. It stays locked after a won't fix.

## The in-game DevTools

The right side of the incident screen is a DevTools panel with the same tabs as Chrome's:

| Tab | What it shows | Ships with the PR? |
|---|---|---|
| Elements | The module's live DOM. Hover an element to outline it on the page. Read-only for now. | Hand edits never ship (and there are none to make yet). |
| Console | The crew's story, the station's warnings and errors (with a link to the line in Sources), failed requests (with a link to Network), and a prompt that runs code on the station (`await` works). The log survives station restarts. Scroll up to read, and a "↓ N new messages" pill takes you back to the latest. | No: console changes are gone after the deploy. |
| Sources | The station's files and the editor. Lines that differ from the original are marked in the gutter: green for added, blue for modified, a red wedge where lines were deleted. Click a mark, or **Changes** for the whole file, to see the original lines inline with the changed words highlighted, and to revert a change. | Yes, once saved. |
| Network | Every station request: headers, payload, response. The list fills the panel until you pick a request (× closes the details; ↑/↓ walk the list). Failed requests are red and counted on the tab. When some are out of view, a red pill in the list's corner says how many and jumps to the newest. Reported by the ground station (service worker), so nothing on the page is patched to collect it. | Not applicable. |
| Application | The station's localStorage: pick a key to view and edit it; add, delete, then **Restart station**. | Yes. |

How it works:
- **Console:** a tiny hook wraps `console.log/info/warn/error/debug` before any station code runs, and passes every call through. The hook is injected with an inline source map that puts it on Chrome's ignore list (`x_google_ignoreList`), so the browser's own console still points at the station's code, not the hook. Uncaught errors and unhandled rejections are captured too.
- **Network:** the service worker reports each station request and response to the page with `postMessage`. Its own `/uplink/log` (used by the hidden checks) is left out.
- The Console and Network logs are kept in sessionStorage across restarts (like "Preserve log"), and cleared for a new round.
- **Cues:**
  - Tab badges count what's broken since the last restart: the Console's errors and warnings, and Network's failed requests. Screen readers hear the count in the tab's name.
  - Network's pill pulses three times for a failure you haven't opened or scrolled to, then holds still. With reduced motion it doesn't pulse.
  - Cues use generic signals only (failed requests, errors, warnings, new output), never an incident's endpoint or key, so they work for every incident.

## Under the hood (spoilers)

```bash
npm test             # unit tests (Vitest)
npm run test:e2e     # browser scenarios in real Chrome (Playwright, uses installed Chrome)
npm run typecheck
npm run build        # production build in dist/
```

### How it fits together

| Piece | Where | What it does |
|---|---|---|
| Home page | `index.html`, `src/shell/` | Splash, station, alarm; today's review and debrief. |
| Incident page | `play/<incident>/`, `src/engine/` | Loads the station, the in-game DevTools (`src/engine/devtools/`), the editor and its inline diff (`editor.ts`, `inlineDiff.ts`), the deploy and grading. |
| Shared UI | `src/ui/` | Theme; the space backdrop (`space.ts`, with spinning planets drawn by a worker in `planets.ts` and `sky.worker.ts`); the 3D station, which you can turn any way (drag it, twist near its edge to roll, or use the arrow keys and Q/E; a double-click or Home sets it straight); module focus and info (`moduleInfo.ts`, with its copy in `modules.ts`; each module's camera view is in `station3d.ts`); the duck, which talks, yells and quacks; navbar and menu, review and debrief, sounds, stats. |
| Station app | `public/station/<incident>/` | Plain, unminified scripts and CSS the player reads and fixes. |
| Snapshot | `scripts/snapshot.mjs` → `src/puzzles/<incident>/files.json` | Build step that copies the original files: the editor's originals and the grader's baseline. It runs before `dev`, `build`, `typecheck` and the tests, and its output isn't committed. |
| Ground station | `public/sw.js` | A service worker. It plays Earth's API (so there is no backend) and serves the station's files: your saved edit if there is one, otherwise the original. |
| Manifest | `src/puzzles/<incident>/manifest.ts` | Files, seeded state, symptom, hidden checks, fix sites, hints (a ladder from a nudge to a near-answer; see `Hint` in `src/engine/types.ts`), the console story, and the incident's text (page details, review voice, trail, Principal fix). |

Notes:
- The game's UI lives in a shadow DOM. On the incident page, the station app (`#ground-link`) is the only thing in the page's light DOM, so it's what players inspect in Elements, and the game's CSS never touches it.
- Saved edits live in the tab's session. On every load they're copied into Cache Storage, and the service worker serves them at the files' real URLs, so Network, Sources and stack traces all show your version.
- Your history and settings live in **IndexedDB**, not localStorage. localStorage belongs to the station: players inspect, edit and sometimes clear it, and each new incident starts it fresh.
- Sounds are synthesized with Web Audio and only start after you've clicked something, so the console never shows an autoplay warning.
- Fonts are self-hosted (Pixelify Sans, Chakra Petch, JetBrains Mono), so the Network panel only ever shows this site.
- The sky turns once every 20 minutes and follows the time of day, so it carries on across screens and reloads.
  - Everything that moves is either a CSS transform or drawn in a worker, so the backdrop costs the code editor nothing.
  - With reduced motion, the sky stands still.

### How a PR is graded

1. **Deploy:** restart the station from saved files and stored data, and give it up to 4 s to clear the symptom.
2. **List what shipped:**
   - **Files:** each edited file is diffed against the snapshot. Edits inside a station function count against that function (`fn:station.<path>`); edits outside functions count against the file (`file:<name>.js`). Sizes are in tokens, so comments and whitespace are free.
   - **Data:** localStorage is compared with the seeded state, key by key.
   - **Masking:** new code that hides errors (an empty catch, a hardcoded fallback or return value) is flagged.
3. **Run hidden checks** against the ground station's log, counting only traffic since the deploy, with copies of `fetch` captured before any station code ran.
4. **Classify:** **Mitigated** if any hidden check fails. **Clean** if every change is at a fix site, nothing hides errors, and the fix is no more than twice the reference fix's size. **Fixed** otherwise.
5. **Rank:** quality × graded time, where each duck hint adds a minute. One table (`RANK_MATRIX` in `src/engine/grade.ts`) decides it, and the debrief draws the same table:

| | ≤ 2 min | 2–5 min | 5–10 min | 10 min + |
|---|---|---|---|---|
| Clean | Principal | Staff | Senior | Mid |
| Fixed | Staff | Senior | Mid | Junior |
| Mitigated | Junior | Junior | Junior | Intern |
| Won't fix | Fired | Fired | Fired | Fired |

Mitigated tops out at Junior because the bug is still there. Old won't-fix records saved before Fired existed are read as Fired.

### Tests

- **Unit** (`tests/unit/`): function extraction, token sizes, lint, line and word diffs, what a PR ships, the rank matrix (including Fired), shift days and stats, every incident's duck hints (the voice, unique lines, Show me targets that exist), and each module's focus view (whole, nothing in front of it, clear of the read and the cards).
- **Browser** (`tests/e2e/`, stable over 3 repeats):
  - **Fix paths:** every fix path for #142.
  - **Game flow:** splash to alarm to incident, clicking the module, review and debrief, won't fix and Fired (including old records), an incident in progress, practice runs, the menu and sound setting, and a check that the console stays clean apart from the story and the real clues.
  - **In-game DevTools:** the Console's story, warnings, source links and prompt; Network's headers, payload and response; the Principal fix done entirely in Application; Elements; the log surviving a restart. The cues: the failed-requests pill (by keyboard, going quiet, behind a filter, reduced motion), the tab badges, the Console's new-messages pill, the Application prompt, and a restored Console line's link to Network.
  - **Editor:** a visible selection, change markers, the inline diff and revert.
  - **Station and sky:**
    - dragging, turning it right over and rolling it, with the mouse and the keys;
    - setting it straight;
    - clicks that still go in;
    - reduced motion.
  - **Module info:**
    - Locked before the round ends, in a practice run and after a won't fix.
    - At 1280×800 and 1440×900, every module's card and hull focus it: the module whole on screen, left of the read and under no card, its card on top, the read in view without scrolling, and the right info. A mitigated module shows its status.
    - Switching modules; closing with Escape, ×, a click anywhere else, a drag or the arrow keys. A click in the read doesn't close it. The menu and See the debrief still work. A double-click closes, then sets the station straight.
    - Reduced motion cuts straight in and out. With motion, the station turns, the read pops in as it lands, and it holds still while open.
    - The keyboard works, and focus goes back to the card.
  - **Duck:** talking, the heal quack and the yell. The hints: all five in order, each Show me landing in the right place (even after an edit moves the code), and long hints fitting at 1440×900 and 1280×800.
- The browser tests build the app in `e2e` mode (which keeps the `window.__oopsie` test hook) and serve it with `vite preview` on port 5299, so they don't depend on a dev server you have open. Set `E2E_PORT` to use another port. Each port gets its own build folder, so several runs can go side by side.

<details>
<summary>Every fix path for #142, and how it's graded (the answer)</summary>

| Player action | Graded | Why |
|---|---|---|
| Turn off the stale flag in localStorage, reload | Clean, Principal | 1-token data change at a fix site |
| Edit `'text'` → `'json'` in `config.js`, ⌘S | Clean | 1-token change inside `station.loadConfig` |
| Rewrite `serialize()` / `buildHeaders()` in `comms.js` | Fixed (downstream) | works, but patched the consumers, not the cause |
| `localStorage.clear()`, reload | Fixed (side effects) | wiped the crew's drafts, prefs and theme |
| Right fix plus an empty `catch` in `flush()` | Fixed (masking) | hides future uplink errors |
| Right fix plus a CSS edit | Fixed (side effect) | stylesheet changed |
| Set `station.config.comms.encoding = 'json'` in the console | Mitigated, Junior | heals the page, gone after the deploy |
| Fake `fetch` in the console / hand-edit the DOM in Elements | Mitigated | gone after the deploy |
| Patch `send()` only in `comms.js` | Mitigated | telemetry still uses the broken helpers |

</details>

### Known limits

- One incident so far, so every day pages #142. The home page picks today's incident in one place (`INCIDENT` in `src/shell/main.ts`).
- Desktop only. Mobile is out of scope for now.
- One round per browser at a time: two tabs playing at once would overwrite each other's saved edits.
- The grader isn't tamper-proof (honor system).
- If you install new dependencies while `npm run dev` is running, restart it.

### Rules for writing incidents

1. Put station logic in functions on `station.*`, so the grader can say which function an edit touched.
2. Hidden checks verify through the ground station (server-side truth), never through client state alone.
3. Give the cause a second consumer (telemetry here), so a patch at the symptom's call site fails a hidden check.
4. Seed persistent state once per incident, never on reload.
5. Keep the console clean apart from the story and the real clues. Players read it.
6. Make sure a Clean fix exists in the files or stored data. The cause can live in code that's findable by reading, or in runtime state that needs DevTools to see. Mix both across days.
7. Write the incident's text in the manifest: the page details, the healed line, the reviewer's opener, the trail through DevTools (with the fix sites each step covers), and the Principal fix.
8. Network's cue only flags failed requests (status 400 or above, or no response). If your evidence is a successful request, make it reachable another way: a Console line that links to it, or a hint's Show me.
9. Write five hints, one per rung of the ladder documented on `Hint` in `src/engine/types.ts`:
   - a nudge;
   - where to look;
   - the evidence read aloud;
   - where the bad value comes from;
   - a near-answer naming where the cause lives.

   Give every hint after the first a Show me target. Targets resolve on click, never by line number. The last one points at the Principal fix site.
