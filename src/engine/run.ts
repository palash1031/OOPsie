// Runs one incident: seeds the bug, loads the station from its files (with the
// player's saved edits), watches for the symptom to clear, and deploys and
// grades the PR.
//
// Every save restarts the station (a page reload), and so does Open PR: the
// deploy boots the station from the saved files and stored data only, so
// console patches and hand edits to the page don't ship.
import { incidentFor, today } from '../puzzles/rotation';
import { gradedMsOf, loadHistory, recordShift, summarize, type Outcome, type ShiftRecord } from '../ui/stats';
import { initSound, play } from '../ui/sound';
import { rankFor } from './grade';
import { grade } from './grader';
import { connectGroundStation } from './groundStation';
import { mountModuleScreen, type ModuleActions } from './module';
import { installCapture } from './devtools/capture';
import { captureNatives } from './natives';
import { finished, loadSession, saveSession, startSession, type Session } from './session';
import { claimStation, loadStationFiles, publishEdits } from './station';
import { tellStory } from './story';
import type { GradeReport, HintTarget, PuzzleManifest } from './types';

const WATCH_INTERVAL_MS = 250;
/** How long a deployed station gets to clear the symptom before the hidden checks run. */
const SETTLE_TIMEOUT_MS = 4000;
const STATION_URL = '/#/station';

export interface Snapshot {
  puzzle: string;
  files: Record<string, string>;
}

export interface RunningPuzzle {
  ready: boolean;
  /** The manifest's booted(): the station is up and drawn. False if it throws. */
  booted(): boolean;
  /** The manifest's symptomPresent(), as the game reads it: true if it throws. */
  symptomPresent(): boolean;
  mitigated(): boolean;
  /** Starts the deploy. The page restarts, and the report arrives on the next load. */
  openPR(): Promise<void>;
  /** Resolves with the report once this page load has one. */
  result(): Promise<GradeReport>;
  session(): Session | null;
  /** Same as saving in the editor: stores the file and restarts the station. */
  saveFile(file: string, source: string): void;
}

async function settle(manifest: PuzzleManifest): Promise<void> {
  const until = Date.now() + SETTLE_TIMEOUT_MS;
  while (Date.now() < until) {
    try {
      if (!manifest.symptomPresent()) return;
    } catch {
      // still broken
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Starts the station in a task of its own, so an error in it is uncaught, as in a
 * real app: the Console shows it with a link to the line that threw, and the
 * rest of the round (the story, the duck, the fix) carries on.
 */
function bootStation(manifest: PuzzleManifest): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(() => {
      try {
        if (manifest.boot) manifest.boot();
        else {
          const station = (window as { station?: { boot?: unknown } }).station;
          if (typeof station?.boot !== 'function') {
            console.error('Station failed to boot: there is no station.boot(). A station file may have failed to load.');
            return;
          }
          station.boot();
        }
      } finally {
        resolve();
      }
    });
  });
}

const safely = (read: () => boolean, fallback: boolean) => {
  try {
    return read();
  } catch {
    return fallback;
  }
};

export async function runPuzzle(manifest: PuzzleManifest, snapshot: Snapshot): Promise<RunningPuzzle> {
  // Before any station code runs, so the grader keeps untouched copies.
  const natives = captureNatives();
  const originals = snapshot.files;
  // Looked up on each call, so the in-game Console's hook sees the crew's story too.
  const log = (...args: unknown[]) => console.log(...args);
  void initSound();

  let session = loadSession(manifest.id);
  if (!session) {
    // Opened directly, without coming through the station's alarm. Only today's
    // incident, before today has a result, counts; anything else is practice.
    const now = Date.now();
    const day = today(now);
    const paged = incidentFor(day);
    const todays = paged.id === manifest.id;
    const played = (await loadHistory()).some((r) => r.day === day && !r.practice);
    session = startSession(manifest.id, now, { day, practice: !todays || played, rerun: todays && paged.rerun });
  }
  const s = session;
  // The in-game DevTools start listening before any station code runs.
  const store = installCapture(manifest.id, s.startedAt);
  // localStorage gets this round's station data: seeded once per round, or put back after another round had it.
  if (!finished(s)) claimStation(s, manifest.seedStorage);

  let mitigated = false;
  let resolveResult!: (report: GradeReport) => void;
  const result = new Promise<GradeReport>((resolve) => (resolveResult = resolve));

  const savedText = (file: string) => s.edits[file] ?? originals[file];
  const currentText = (file: string) => s.drafts[file] ?? savedText(file);
  const marks = () => ({
    edited: Object.keys(s.edits),
    drafts: Object.keys(s.drafts),
    changed: Object.keys(originals).filter((file) => currentText(file) !== originals[file]),
    open: s.openFile,
  });
  const done = () => Boolean(s.report || s.deploy || s.wontfix);

  const say = (text: string, meta = '', mood: 'calm' | 'panic' | 'happy' = 'calm', show?: HintTarget) => {
    s.duckLine = { text, meta, mood };
    saveSession(s);
    screen.duckSay(text, meta, mood, show);
  };

  const askDuck = () => {
    if (done()) return;
    if (s.hints >= manifest.hints.length) {
      say('Quack. That’s all I’ve got. Explain it to me out loud, that usually helps.');
      return;
    }
    const hint = manifest.hints[s.hints];
    s.hints += 1;
    play('quack');
    screen.setHints(s.hints, manifest.hints.length);
    say(hint.text, 'Hint ' + s.hints + ' of ' + manifest.hints.length + ' · added 1:00 to your time', 'calm', hint.show);
    // Plain text in the Console: the bubble has the "Show me" button.
    log('%c🦆 ' + hint.text, 'color: #FFD23F; font-weight: 600');
  };

  const rememberEditor = async () => {
    if (!s.openFile) return;
    try {
      const position = (await screen.editor()).position();
      s.editorPosition = { file: s.openFile, ...position };
    } catch {
      // No editor (it failed to load): nothing to remember.
    }
  };

  const saveFile = (file: string, source: string) => {
    if (done()) return;
    if (!(file in originals)) throw new Error('No station file called ' + file);
    if (source === originals[file]) delete s.edits[file];
    else s.edits[file] = source;
    delete s.drafts[file];
    play('save');
    void rememberEditor().finally(() => {
      saveSession(s);
      setTimeout(() => location.reload(), 150);
    });
  };

  const openPR = async (): Promise<void> => {
    if (done()) return;
    if (!mitigated) throw new Error('The symptom is still there, so there is nothing to ship yet.');
    const unsaved = Object.keys(s.drafts);
    if (unsaved.length) throw new Error('Save or reset ' + unsaved.join(', ') + ' first. Unsaved changes can’t ship.');
    s.deploy = { at: Date.now() };
    await rememberEditor();
    saveSession(s);
    play('deploy');
    screen.startDeploy(manifest.hiddenTests.map((t) => t.name)).step(0, 'run');
    setTimeout(() => location.reload(), 600);
  };

  const makeRecord = (outcome: Outcome, report: GradeReport | null, endedAt: number): ShiftRecord => {
    const elapsedMs = report ? report.time.elapsedMs : Math.max(0, endedAt - s.startedAt);
    return {
      id: s.day + ':' + manifest.id + (s.practice ? ':practice:' + s.startedAt : ''),
      day: s.day,
      incident: manifest.id,
      practice: s.practice,
      ...(s.rerun ? { rerun: true } : {}),
      outcome,
      // A shipped PR keeps the grader's rank; a won't fix gets the rubric's (Fired).
      rank: report?.rank ?? rankFor(outcome, gradedMsOf({ report, elapsedMs, hints: s.hints })),
      elapsedMs,
      hints: s.hints,
      report,
      at: Date.now(),
    };
  };

  const showOutcome = async (view: 'review' | 'debrief', reveal = false) => {
    const record = s.record!;
    const summary = summarize(await loadHistory(), today());
    screen.showOutcome({ manifest, record, summary }, view, {
      onDebrief: () => {
        s.view = 'debrief';
        saveSession(s);
        void showOutcome('debrief');
      },
      onStation: () => {
        location.href = STATION_URL;
      },
    }, reveal);
  };

  const wontFix = async () => {
    if (done()) return;
    if (!(await screen.confirmWontFix())) return;
    const at = Date.now();
    s.wontfix = { at };
    s.record = makeRecord('wontfix', null, at);
    s.view = 'debrief';
    saveSession(s);
    await recordShift(s.record);
    await showOutcome('debrief', true);
  };

  let draftTimer: ReturnType<typeof setTimeout> | undefined;
  const actions: ModuleActions = {
    onAskDuck: askDuck,
    onOpenPR: () => {
      openPR().catch((error: Error) => screen.notify(error.message));
    },
    onWontFix: () => void wontFix(),
    onLeave: () => {
      void rememberEditor().finally(() => {
        saveSession(s);
        location.href = STATION_URL;
      });
    },
    onRestart: () => {
      play('save');
      void rememberEditor().finally(() => {
        saveSession(s);
        setTimeout(() => location.reload(), 150);
      });
    },
    onTab(tab) {
      s.devtoolsTab = tab;
      saveSession(s);
    },
    async onOpenFile(file, line) {
      if (!(file in originals)) return;
      s.openFile = file;
      saveSession(s);
      screen.setFiles(marks());
      const editor = await screen.editor().catch(() => null);
      if (!editor) return;
      const position = !line && s.editorPosition?.file === file ? s.editorPosition : null;
      editor.open(file, currentText(file), position, originals[file]);
      if (line) editor.goToLine(line);
      else editor.focus();
    },
    async onReset(file) {
      (await screen.editor()).replace(originals[file]);
    },
    onChange(file, doc) {
      if (doc === savedText(file)) delete s.drafts[file];
      else s.drafts[file] = doc;
      screen.setFiles(marks());
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => saveSession(s), 200);
    },
    onSave: saveFile,
  };

  const screen = mountModuleScreen(document.getElementById('oopsie')!, manifest, Object.keys(originals), actions, {
    practice: s.practice,
    rerun: s.rerun,
    store,
    stationRoot: document.getElementById(manifest.app.rootId)!,
    tab: s.devtoolsTab,
    fileText: currentText,
  });
  (window as unknown as { duck: () => string }).duck = () => {
    askDuck();
    return 'Quack.';
  };
  screen.setHints(s.hints, manifest.hints.length);
  screen.setClock(Date.now() - s.startedAt);
  if (s.duckLine) {
    // If the last line was a hint, its "Show me" button comes back with it.
    const { text, meta, mood } = s.duckLine;
    screen.duckSay(text, meta, mood, manifest.hints.find((hint) => hint.text === text)?.show);
  }

  const hook = {
    ready: true,
    booted: () => safely(() => manifest.booted(), false),
    symptomPresent: () => safely(() => manifest.symptomPresent(), true),
    mitigated: () => mitigated,
    openPR,
    result: () => result,
    session: () => loadSession(manifest.id),
    saveFile,
  };

  if (finished(s)) {
    // The incident is over: show the result, and leave the station switched off.
    if (s.report) resolveResult(s.report);
    await showOutcome(s.report ? s.view : 'debrief');
    return hook;
  }

  const deploy = s.deploy ? screen.startDeploy(manifest.hiddenTests.map((t) => t.name)) : null;
  deploy?.step(0, 'run');

  await connectGroundStation(manifest.id);
  await publishEdits(manifest, s.edits);
  const bootedAt = Date.now();
  await loadStationFiles(manifest);
  await bootStation(manifest);

  const edited = Object.keys(s.edits);
  if (!s.storyTold) {
    tellStory(manifest.story, log);
    s.storyTold = true;
    saveSession(s);
  } else {
    const what = s.deploy ? 'from your PR' : edited.length ? 'with your changes to ' + edited.join(', ') : '';
    log('%c↻ Station restarted' + (what ? ' ' + what : ''), 'color: #8C97AD');
  }

  if (s.deploy && deploy) {
    const submittedAt = s.deploy.at;
    screen.setClock(submittedAt - s.startedAt);
    void (async () => {
      deploy.step(0, 'done');
      deploy.step(1, 'run');
      await settle(manifest);
      deploy.step(1, 'done');
      deploy.step(2, 'run');
      const report = await grade({
        manifest,
        originals,
        edits: s.edits,
        natives,
        bootedAt,
        startedAt: s.startedAt,
        submittedAt,
        hints: s.hints,
        onCheck: (index, check) => deploy.check(index, check),
      });
      const passed = report.checks.filter((c) => c.pass).length;
      deploy.step(2, passed === report.checks.length ? 'done' : 'fail');
      deploy.finish(passed, report.checks.length);
      s.report = report;
      s.record = makeRecord(report.quality, report, submittedAt);
      s.view = 'review';
      saveSession(s);
      await recordShift(s.record);
      log('%cPR graded: ' + report.rank + ' (' + report.quality + ')', 'color: #FFD23F; font-weight: 700', report);
      resolveResult(report);
      await wait(1100);
      await showOutcome('review', true);
    })();
  } else {
    screen.setFiles(marks());
    if (s.openFile && s.openFile in originals) void actions.onOpenFile(s.openFile);
    const tick = () => {
      if (done()) return;
      screen.setClock(Date.now() - s.startedAt);
      let present = true;
      try {
        present = manifest.symptomPresent();
      } catch {
        present = true;
      }
      if (present === mitigated) {
        mitigated = !present;
        screen.setHealed(mitigated);
        if (mitigated) {
          play('heal');
          if (!s.duckReacted) {
            s.duckReacted = true;
            say(manifest.duck.healed, '', 'happy');
          }
        }
      }
    };
    tick();
    setInterval(tick, WATCH_INTERVAL_MS);
  }

  return hook;
}
