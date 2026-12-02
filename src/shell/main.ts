// The home page: the splash, then the station, where the page lands and you
// copy it, then today's review and debrief when you come back.
//   #/                    splash
//   #/station             the station (calm, then the alarm)
//   #/review/<record id>  the PR review for a finished shift
//   #/debrief/<record id> the debrief for a finished shift
import '../ui/fonts';
import themeCss from '../ui/theme.css?inline';
import { finished, loadSession, startSession, type Session } from '../engine/session';
import { manifest } from '../puzzles/comms-uplink/manifest';
import { $, html, shadow, wait, type Raw } from '../ui/dom';
import { duckSvg } from '../ui/duck';
import { icon } from '../ui/icons';
import { bindMenu, navHtml } from '../ui/nav';
import { debriefHtml, reviewHtml, wireOutcome, QUALITY_LABEL } from '../ui/outcome';
import { initSound, play } from '../ui/sound';
import { spaceHtml } from '../ui/space';
import { createModuleInfo, moduleStatus, type ModuleIncident, type ModuleInfo } from '../ui/moduleInfo';
import { createStation, type ModuleKey, type Station } from '../ui/station3d';
import { formatClock, loadHistory, nextPageAt, shiftDay, summarize, type ShiftRecord, type StatsSummary } from '../ui/stats';

/** Today's incident. There is one so far; with more, this picks by shift day. */
const INCIDENT = { manifest, url: '/play/comms-uplink/' };
const ALARM_DELAY_MS = 2600;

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

const tabSession = (): Session | null => loadSession(manifest.id);
const inProgress = (s: Session | null) => !!s && !finished(s);

async function route() {
  teardown();
  const hash = location.hash.replace(/^#\/?/, '');
  const history = await loadHistory();
  const now = Date.now();
  const today = shiftDay(now);
  const summary = summarize(history, today);
  const [view, id] = hash.split('/');
  if ((view === 'review' || view === 'debrief') && id) {
    const wanted = decodeURIComponent(id);
    const record = history.find((r) => r.id === wanted) ?? (tabSession()?.record?.id === wanted ? tabSession()!.record : null);
    if (record) return renderOutcome(view, record, summary);
  }
  if (view === 'station') return renderStation(summary, today);
  return renderSplash(summary);
}

window.addEventListener('hashchange', () => void route());
window.addEventListener('pageshow', (event) => {
  if (event.persisted) void route(); // back from the incident page: redraw, don't show a half-zoomed station
});
void route();

// ---------- Splash ----------

function renderSplash(summary: StatsSummary) {
  const session = tabSession();
  const today = summary.today;
  const status = inProgress(session)
    ? html`<span class="waiting"><span class="dot pulse"></span>Incident #${manifest.number} in progress. The clock is running.</span>`
    : today
      ? html`<span class="waiting done${today.rank === 'Fired' ? ' fired' : ''}"><span class="dot"></span>Incident #${manifest.number} ${today.outcome === 'wontfix' ? 'closed as won’t fix, ranked ' + today.rank : 'closed as ' + today.rank}. Next page in&nbsp;<span class="mono" data-countdown></span></span>`
      : html`<span class="waiting"><span class="dot pulse"></span>Incident #${manifest.number} is waiting</span>`;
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
      const now = Date.now();
      startSession(manifest.id, now, { day: shiftDay(now), practice });
    }
    shell.querySelector('.page-panel')?.classList.add('fade-out');
    caption.classList.add('fade-out');
    await station?.zoomIn();
    location.href = INCIDENT.url;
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
          <span class="sev-badge">${manifest.sev}</span>
          <span class="module-tag">${manifest.module}</span>
          <span class="incident-id">Incident #${manifest.number}</span>
          ${o.practice ? html`<span class="chip chip-practice">Practice run, not recorded</span>` : ''}
        </div>
        <h1 class="alarm-title">${manifest.title}</h1>
        <dl class="facts">
          <div><dt>Paged</dt><dd>You, on-call engineer</dd></div>
          <div><dt>Reported by</dt><dd>${manifest.page.reportedBy}</dd></div>
          <div><dt>First seen</dt><dd class="mono">${manifest.page.firstSeen}</dd></div>
          <div><dt>Crew affected</dt><dd>${manifest.page.crewAffected}</dd></div>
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
    mountStation({ broken: manifest.stationModule, failure: manifest.failure, onEnter: () => void go(practice) });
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
    mountStation({ broken: manifest.stationModule, failure: manifest.failure, onEnter: () => void go(null) });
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
          <p class="panel-sub">Incident #${manifest.number} ${verdict}. Next page in <span class="mono" data-countdown></span>.</p>
        </div>
        <div class="panel-actions">
          <button type="button" class="btn btn-primary btn-sm" data-debrief>See the debrief</button>
          <button type="button" class="btn btn-ghost" data-practice>Practice run</button>
        </div>
      </div>`.value;
    caption.textContent = fixed
      ? 'Comms is back. Every module is green until the next page.'
      : 'The bug is still in there. Comms will hold, mostly.';
    // Once today's official shift has shipped a PR (Clean, Fixed or Mitigated), any
    // module can be clicked for its info. Not after a won't fix; a practice run's
    // result never shows here (today's official record does).
    const inspect = !record.practice && record.outcome !== 'wontfix';
    let info: ModuleInfo | null = null;
    const onInspect = inspect ? (key: ModuleKey) => info?.open(key) : undefined;
    // A drag (or the keys) mid-focus hands the station back to the player, and the read goes with the focus.
    const onRelease = inspect ? () => info?.close() : undefined;
    mountStation(fixed
      ? { broken: null, repaired: manifest.stationModule, onInspect, onRelease }
      : { broken: manifest.stationModule, failure: manifest.failure, onInspect, onRelease });
    if (inspect) {
      caption.insertAdjacentHTML('beforeend', html` <span class="caption-hint" data-caption-hint>Click any module to read up on it.</span>`.value);
      // Only today's incident so far; with a daily rotation, pass every module's incidents.
      const incidents: ModuleIncident[] = [{ module: manifest.stationModule, number: manifest.number, day: record.day, outcome: record.outcome }];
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

function renderOutcome(view: string, record: ShiftRecord, summary: StatsSummary) {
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
