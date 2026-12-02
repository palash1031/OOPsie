// The home page: the splash, then the station, where the page lands and you
// copy it, then today's review and debrief when you come back.
//   #/                    splash
//   #/station             the station (calm, then the alarm)
//   #/review/<record id>  the PR review for a finished shift
//   #/debrief/<record id> the debrief for a finished shift
import '../ui/fonts';
import themeCss from '../ui/theme.css?inline';
import { finished, loadSession, openSessions, startSession, type Session } from '../engine/session';
import type { IncidentMeta } from '../engine/types';
import { loadManifest } from '../puzzles/load';
import { incidentFor, metaFor, playUrl, today as shiftDayToday } from '../puzzles/rotation';
import { $, html, shadow, wait, type Raw } from '../ui/dom';
import { duckSvg } from '../ui/duck';
import { icon } from '../ui/icons';
import { bindMenu, navHtml } from '../ui/nav';
import { debriefHtml, reviewHtml, wireOutcome, QUALITY_LABEL } from '../ui/outcome';
import { initSound, play } from '../ui/sound';
import { spaceHtml } from '../ui/space';
import { createModuleInfo, moduleStatus, type ModuleIncident, type ModuleInfo } from '../ui/moduleInfo';
import { createStation, type ModuleKey, type Station } from '../ui/station3d';
import { addDays, formatClock, loadHistory, nextPageAt, summarize, type ShiftRecord, type StatsSummary } from '../ui/stats';

/**
 * Today's incident, from the daily rotation (src/puzzles/rotation.ts): its meta
 * (no answers), and whether it's a rerun. Picked again on every route, so a tab
 * left open past midnight moves on to the next page.
 */
let meta: IncidentMeta;
let rerun = false;
const pickToday = (day: string) => {
  const paged = incidentFor(day);
  meta = metaFor(paged.id)!;
  rerun = paged.rerun;
};
const ALARM_DELAY_MS = 2600;
/** "Thu 3 Dec" */
const dayLabel = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

const root = shadow(document.getElementById('app')!, themeCss);
void initSound();

let cleanups: (() => void)[] = [];
const onLeave = (fn: () => void) => cleanups.push(fn);
let station: Station | null = null;

function teardown() {
  cleanups.forEach((fn) => fn());
  cleanups = [];
  station?.destroy();
  station = null;
}

const tabSession = (): Session | null => loadSession(meta.id);
const inProgress = (s: Session | null) => !!s && !finished(s);
/** Another incident's round, still open in this tab (yesterday's, say). Its day counts once it's finished. */
const otherOpenRound = (): Session | null => openSessions().find((s) => s.puzzle !== meta.id && !s.practice) ?? null;
/** A record from this tab's sessions: today's practice runs, or a round just finished. */
const sessionRecord = (id: string) => {
  const record = loadSession(id.split(':')[1] ?? '')?.record;
  return record?.id === id ? record : null;
};

async function route() {
  teardown();
  const hash = location.hash.replace(/^#\/?/, '');
  const history = await loadHistory();
  const now = Date.now();
  const today = shiftDayToday(now);
  pickToday(today);
  const summary = summarize(history, today);
  const [view, id] = hash.split('/');
  if ((view === 'review' || view === 'debrief') && id) {
    const wanted = decodeURIComponent(id);
    const record = history.find((r) => r.id === wanted) ?? sessionRecord(wanted);
    if (record) return renderOutcome(view, record, summary);
  }
  if (view === 'station') return renderStation(summary, today);
  return renderSplash(summary, today);
}

window.addEventListener('hashchange', () => void route());
window.addEventListener('pageshow', (event) => {
  if (event.persisted) void route(); // back from the incident page: redraw, don't show a half-zoomed station
});
void route();

// ---------- Splash ----------

function renderSplash(summary: StatsSummary, day: string) {
  const session = tabSession();
  const today = summary.today;
  const status = inProgress(session)
    ? html`<span class="waiting"><span class="dot pulse"></span>Incident #${meta.number} in progress. The clock is running.</span>`
    : today
      ? html`<span class="waiting done${today.rank === 'Fired' ? ' fired' : ''}"><span class="dot"></span>Incident #${metaFor(today.incident)?.number ?? meta.number} ${today.outcome === 'wontfix' ? 'closed as won’t fix, ranked ' + today.rank : 'closed as ' + today.rank}. Next page in&nbsp;<span class="mono" data-countdown></span></span>`
      : html`<span class="waiting"><span class="dot pulse"></span>Incident #${meta.number}${rerun ? ' (a rerun)' : ''} is waiting</span>`;
  // A round from another day, still open: finishing it counts for the day it was paged.
  const open = otherOpenRound();
  const when = open && (open.day === addDays(day, -1) ? 'yesterday' : open.day === day ? 'earlier today' : dayLabel(open.day));
  const openLine = open
    ? html`<span class="waiting open-round"><span class="dot pulse"></span>Incident #${metaFor(open.puzzle)?.number ?? '?'} from ${when} is still open.
        <button type="button" class="btn btn-ghost" data-resume>Back to the incident</button></span>`
    : '';
  const label = summary.last30.some((m) => m !== 'none')
    ? 'Last 30 shifts: green resolved, orange mitigated, red closed as won’t fix, grey missed'
    : 'Last 30 shifts: none yet';
  root.innerHTML = html`
    <div class="app splash-app">
      ${spaceHtml()}
      ${navHtml()}
      <main class="splash" data-splash>
        <div class="duck-hero float" aria-hidden="true">${duckSvg('calm')}</div>
        <h1 class="title">OOPsie</h1>
        <p class="subtitle">Station Localhost</p>
        <p class="howto">Every day something on the station breaks. Debug it in DevTools, then fix the code.</p>
        <button type="button" class="btn btn-primary btn-xl" data-report>Report for duty</button>
        ${status}
        ${openLine}
      </main>
      <section class="record" aria-label="Your duty record" data-record>
        <div class="record-grid">
          <div class="record-cell"><span class="record-label">Streak</span><span class="record-value gold">${summary.streak} ${summary.streak === 1 ? 'day' : 'days'}</span></div>
          <div class="record-cell"><span class="record-label">Uptime, 90 days</span><span class="record-value ${summary.uptime === null ? 'none' : 'green'}">${summary.uptime === null ? '—' : summary.uptime + '%'}</span></div>
          <div class="record-cell"><span class="record-label">Usual rank</span><span class="record-value ${summary.usualRank === 'Fired' ? 'red' : summary.usualRank ? 'cyan' : 'none'}">${summary.usualRank ?? '—'}</span></div>
          <div class="record-cell wide">
            <span class="record-label">Last 30 shifts</span>
            <div class="shift-bar" role="img" aria-label="${label}">${summary.last30.map((mark) => html`<span class="shift ${mark}"></span>`)}</div>
          </div>
        </div>
      </section>
    </div>`.value;
  const app = $(root, '.app');
  bindMenu(app, [], () => {});
  tickCountdown();
  root.querySelector('[data-resume]')?.addEventListener('click', () => {
    play('tap');
    location.href = playUrl(open!.puzzle);
  });
  $(root, '[data-report]').addEventListener('click', async () => {
    play('tap');
    $(root, '[data-splash]').classList.add('leaving');
    $(root, '[data-record]').classList.add('leaving');
    await wait(420);
    location.hash = '#/station';
  });
}

function tickCountdown() {
  const update = () => {
    for (const el of root.querySelectorAll('[data-countdown]')) el.textContent = formatClock(nextPageAt(Date.now()) - Date.now());
  };
  update();
  const timer = setInterval(update, 1000);
  onLeave(() => clearInterval(timer));
}

// ---------- The station: calm, then the page lands ----------

type Phase = 'calm' | 'alarm' | 'progress' | 'done';

function renderStation(summary: StatsSummary, today: string) {
  const session = tabSession();
  const doneRecord: ShiftRecord | null = summary.today ?? (session && finished(session) && session.day === today ? session.record : null);
  const start: Phase = inProgress(session) ? 'progress' : doneRecord ? 'done' : 'calm';

  root.innerHTML = html`
    <div class="app station-app" data-phase="calm">
      ${spaceHtml()}
      <div class="alarm-tint" aria-hidden="true"></div>
      <div class="stripes top" aria-hidden="true"></div>
      <div class="stripes bottom" aria-hidden="true"></div>
      <div class="station-shell entering" data-shell>
        ${navHtml({ clockLabel: 'Standing by', clock: '00:00:00', clockTone: 'dim' })}
        <main class="station-main">
          <div class="station-inner">
            <section class="page-panel" aria-live="polite" data-panel></section>
            <div class="station-wrap">
              <div class="station-frame" data-station-frame>
                <div data-station></div>
                <div class="module-dock" data-module-dock></div>
              </div>
            </div>
            <p class="caption" data-caption></p>
          </div>
        </main>
      </div>
    </div>`.value;
  const app = $(root, '.app');
  const shell = $(root, '[data-shell]');
  const panel = $(root, '[data-panel]');
  const caption = $(root, '[data-caption]');
  const clockLabel = $(root, '[data-clock-label]');
  const clock = $(root, '[data-clock]');
  bindMenu(shell, [{ id: 'home', label: 'Back to the start', icon: 'home' }], () => (location.hash = '#/'));

  const setClock = (label: string, text: string, tone: 'gold' | 'red' | 'dim', pulse = false) => {
    clockLabel.textContent = label;
    clock.textContent = text;
    clock.className = 'nav-clock-time tone-' + tone + (pulse ? ' pulse' : '');
  };
  const mountStation = (options: Parameters<typeof createStation>[0]) => {
    const view = station?.view(); // keep the angle the player turned it to when the page lands
    station?.destroy();
    station = createStation({ ...options, ...view });
    $(root, '[data-station]').replaceChildren(station.element);
  };
  const go = async (practice: boolean | null) => {
    // null: back to an incident already in progress; otherwise start the clock now.
    play('copy');
    if (practice !== null) {
      // The round belongs to the day it was paged, even if it's copied after midnight.
      startSession(meta.id, Date.now(), { day: today, practice, rerun });
    }
    shell.querySelector('.page-panel')?.classList.add('fade-out');
    caption.classList.add('fade-out');
    await station?.zoomIn();
    location.href = playUrl(meta.id);
  };

  const calm = () => {
    app.dataset.phase = 'calm';
    setClock('Standing by', '00:00:00', 'dim');
    panel.innerHTML = html`
      <div class="panel-row">
        <span class="status-dot pulse"></span>
        <div class="panel-copy">
          <h1 class="panel-title">All systems nominal</h1>
          <p class="panel-sub">Waiting on Mission Control. The page can land any second.</p>
        </div>
        <div class="panel-duck float" aria-hidden="true">${duckSvg('calm')}</div>
      </div>`.value;
    caption.textContent = 'Every module is green. Enjoy it while it lasts.';
    mountStation({ broken: null });
  };

  const alarmPanel = (o: { practice: boolean; resume: boolean }): Raw => html`
    <div class="alarm${o.resume ? '' : ' drop'}">
      <div class="alarm-main">
        <div class="alarm-head">
          <span class="ring-bell">${icon('bell', 27, 2)}</span>
          <span class="sev-badge">${meta.sev}</span>
          <span class="module-tag">${meta.module}</span>
          <span class="incident-id">Incident #${meta.number}</span>
          ${o.practice ? html`<span class="chip chip-practice">Practice run, not recorded</span>` : rerun ? html`<span class="chip chip-rerun">Rerun</span>` : ''}
        </div>
        <h1 class="alarm-title">${meta.title}</h1>
        <dl class="facts">
          <div><dt>Paged</dt><dd>You, on-call engineer</dd></div>
          <div><dt>Reported by</dt><dd>${meta.page.reportedBy}</dd></div>
          <div><dt>First seen</dt><dd class="mono">${meta.page.firstSeen}</dd></div>
          <div><dt>Crew affected</dt><dd>${meta.page.crewAffected}</dd></div>
        </dl>
      </div>
      <div class="alarm-side">
        <div class="duck-sprite panic" aria-hidden="true">${duckSvg('panic')}</div>
        <button type="button" class="btn btn-primary btn-lg" data-copy>${o.resume ? 'Back to the incident' : 'Copy that'}</button>
        <button type="button" class="link-quiet" data-later>Not now</button>
      </div>
    </div>`;

  const alarm = (practice: boolean) => {
    app.dataset.phase = 'alarm';
    shell.classList.remove('entering');
    shell.classList.remove('shake');
    void shell.offsetWidth;
    shell.classList.add('shake');
    play('page');
    setTimeout(() => play('klaxon'), 300);
    setClock('Clock starts when you copy', '00:00:00', 'red', true);
    panel.innerHTML = alarmPanel({ practice, resume: false }).value;
    caption.textContent = 'Or click the failing module to go straight in. The clock starts either way.';
    mountStation({ broken: meta.stationModule, failure: meta.failure, onEnter: () => void go(practice) });
    $(panel, '[data-copy]').addEventListener('click', () => void go(practice));
    $(panel, '[data-later]').addEventListener('click', () => {
      play('tap');
      location.hash = '#/';
    });
    $<HTMLElement>(panel, '[data-copy]').focus({ preventScroll: true });
  };

  const progress = (s: Session) => {
    app.dataset.phase = 'alarm';
    panel.innerHTML = alarmPanel({ practice: s.practice, resume: true }).value;
    caption.textContent = 'You copied this page. The clock is still running.';
    mountStation({ broken: meta.stationModule, failure: meta.failure, onEnter: () => void go(null) });
    $(panel, '[data-copy]').addEventListener('click', () => void go(null));
    $(panel, '[data-later]').addEventListener('click', () => (location.hash = '#/'));
    const tick = () => setClock('Mission elapsed', 'T+' + formatClock(Date.now() - s.startedAt), 'gold');
    tick();
    const timer = setInterval(tick, 250);
    onLeave(() => clearInterval(timer));
  };

  const done = (record: ShiftRecord) => {
    app.dataset.phase = 'calm';
    const fixed = record.outcome === 'clean' || record.outcome === 'fixed';
    const verdict = (record.outcome === 'wontfix' ? 'closed as won’t fix' : QUALITY_LABEL[record.outcome].toLowerCase()) + ', ranked ' + record.rank;
    panel.innerHTML = html`
      <div class="panel-row">
        <span class="status-dot${fixed ? '' : ' pulse'}" style="${fixed ? '' : 'background:#FFA14A'}"></span>
        <div class="panel-copy">
          <h1 class="panel-title">Shift complete</h1>
          <p class="panel-sub">Incident #${meta.number} ${verdict}. Next page in <span class="mono" data-countdown></span>.</p>
        </div>
        <div class="panel-actions">
          <button type="button" class="btn btn-primary btn-sm" data-debrief>See the debrief</button>
          <button type="button" class="btn btn-ghost" data-practice>Practice run</button>
        </div>
      </div>`.value;
    caption.textContent = fixed ? meta.captions.repaired : meta.captions.mitigated;
    // Once today's official shift has shipped a PR (Clean, Fixed or Mitigated), any
    // module can be clicked for its info. Not after a won't fix; a practice run's
    // result never shows here (today's official record does).
    const inspect = !record.practice && record.outcome !== 'wontfix';
    let info: ModuleInfo | null = null;
    const onInspect = inspect ? (key: ModuleKey) => info?.open(key) : undefined;
    // A drag (or the keys) mid-focus hands the station back to the player, and the read goes with the focus.
    const onRelease = inspect ? () => info?.close() : undefined;
    mountStation(fixed
      ? { broken: null, repaired: meta.stationModule, onInspect, onRelease }
      : { broken: meta.stationModule, failure: meta.failure, onInspect, onRelease });
    if (inspect) {
      caption.insertAdjacentHTML('beforeend', html` <span class="caption-hint" data-caption-hint>Click any module to read up on it.</span>`.value);
      // A module's status reads only the day's incident, and one incident pages a day, so today's record is the whole list.
      const incidents: ModuleIncident[] = [{ module: meta.stationModule, number: meta.number, day: record.day, outcome: record.outcome }];
      info = createModuleInfo({
        dock: $(root, '[data-module-dock]'),
        scope: $(root, '[data-station-frame]'),
        card: (key) => station?.element.querySelector<HTMLElement>('.callout[data-key="' + key + '"]') ?? null,
        status: (key) => moduleStatus(key, incidents, record.day),
        focus: (key) => station?.focus(key),
        unfocus: () => station?.unfocus(),
      });
      onLeave(() => info?.destroy());
    }
    const tick = () => {
      const left = formatClock(nextPageAt(Date.now()) - Date.now());
      setClock('Next page in', left, 'gold');
      for (const el of panel.querySelectorAll('[data-countdown]')) el.textContent = left;
    };
    tick();
    const timer = setInterval(tick, 1000);
    onLeave(() => clearInterval(timer));
    $(panel, '[data-debrief]').addEventListener('click', () => {
      play('tap');
      location.hash = '#/debrief/' + encodeURIComponent(record.id);
    });
    $(panel, '[data-practice]').addEventListener('click', () => {
      clearInterval(timer);
      info?.destroy(); // a practice run is a new round: only the failing module reacts again
      info = null;
      alarm(true);
    });
  };

  if (start === 'progress') progress(session!);
  else if (start === 'done') done(doneRecord!);
  else {
    calm();
    const timer = setTimeout(() => alarm(false), ALARM_DELAY_MS);
    onLeave(() => clearTimeout(timer));
  }
}

// ---------- Review and debrief of a finished shift ----------

async function renderOutcome(view: string, record: ShiftRecord, summary: StatsSummary) {
  // The review and debrief need the full manifest of the incident they show: loaded on demand.
  const manifest = await loadManifest(record.incident).catch(() => null);
  if (!manifest) return renderSplash(summary, shiftDayToday());
  const ctx = { manifest, record, summary };
  const content = view === 'review' && record.report ? reviewHtml(ctx) : debriefHtml(ctx, Date.now());
  root.innerHTML = html`<div class="app">${content}</div>`.value;
  const app = $(root, '.app');
  const cleanup = wireOutcome(app, ctx, {
    onDebrief: () => (location.hash = '#/debrief/' + encodeURIComponent(record.id)),
    onStation: () => (location.hash = '#/station'),
  });
  onLeave(cleanup);
  bindMenu(app, [{ id: 'station', label: 'Back to the station', icon: 'back' }], () => (location.hash = '#/station'));
  window.scrollTo(0, 0);
}
