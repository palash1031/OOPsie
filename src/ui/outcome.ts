// After the PR: the review (checks, what shipped, the reviewer, your grade) and
// the debrief (where you landed, the Principal fix, the trail, share, streak).
// Both pages show these: the incident page right after grading, and the home
// page when you come back to today's result.
import { OUTCOMES, RANK_MATRIX, RANKS, timeBand, type Rank } from '../engine/grade';
import { rowWords } from '../engine/linediff';
import type { Change, DiffRow, GradeReport, PuzzleManifest } from '../engine/types';
import { html, type Raw } from './dom';
import { duckSvg } from './duck';
import { icon } from './icons';
import { navHtml } from './nav';
import { play } from './sound';
import { spaceHtml } from './space';
import { formatClock, formatDuration, gradedMsOf, nextPageAt, type Outcome, type ShiftRecord, type StatsSummary } from './stats';

export interface OutcomeContext {
  manifest: PuzzleManifest;
  record: ShiftRecord;
  summary: StatsSummary;
}

export interface OutcomeHandlers {
  onDebrief(): void;
  onStation(): void;
}

export const QUALITY_LABEL: Record<Outcome, string> = { clean: 'Clean', fixed: 'Fixed', mitigated: 'Mitigated', wontfix: "Won't fix" };
const QUALITY_SQUARES: Record<Outcome, string> = { clean: '■■■', fixed: '■■□', mitigated: '■□□', wontfix: '□□□' };
// The live game. A shared result ends with it, so whoever sees one can play.
const GAME_URL = 'https://oopsie-daily.netlify.app';
const BAND_SHORT = ['≤ 2 min', '2–5 min', '5–10 min', '10 min +'];

const plural = (n: number, word: string, many = word + 's') => n + ' ' + (n === 1 ? word : many);
const listing = (items: string[]) =>
  items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];

function siteLabel(site: string): string {
  if (site.startsWith('fn:')) return site.replace(/^fn:station\./, '') + '()';
  if (site.startsWith('storage:')) return site.slice(8);
  if (site.startsWith('file:')) return site.slice(5);
  return site;
}

function sideEffectSummary(changes: Change[]): string {
  const side = changes.filter((c) => c.sideEffect);
  const storage = (what: string) => side.filter((c) => c.kind === 'storage' && c.detail.endsWith(what)).length;
  const parts: string[] = [];
  if (storage('removed')) parts.push(plural(storage('removed'), 'storage key') + ' removed');
  if (storage('added')) parts.push(plural(storage('added'), 'storage key') + ' added');
  if (storage('changed')) parts.push(plural(storage('changed'), 'storage key') + ' changed');
  const files = side.filter((c) => c.kind !== 'storage').map((c) => siteLabel(c.site));
  if (files.length) parts.push(listing(files) + ' changed');
  return parts.join(', ');
}

function fixSummary(changes: Change[]): string {
  return listing(
    changes
      .filter((c) => c.allowed)
      .map((c) => (c.kind === 'storage' ? 'one value in ' + siteLabel(c.site) : plural(c.size, 'token') + ' in ' + siteLabel(c.site))),
  );
}

export function reviewerNote(report: GradeReport, manifest: PuzzleManifest): { verdict: string; tone: 'ok' | 'warn' | 'bad'; text: string } {
  if (report.quality === 'mitigated') {
    const empty = !report.pr.files.length && !report.pr.storage.length;
    const failed = report.checks.filter((c) => !c.pass).map((c) => '“' + c.name + '”');
    return {
      verdict: 'Merged, checks failing',
      tone: 'bad',
      text: empty
        ? 'This PR is empty. Whatever cleared the symptom on your screen lived in the console or the page, and the deploy wiped it. The bug is still in there.'
        : 'Looked fixed on your screen, but after the deploy ' + listing(failed) + ' failed. Whatever stopped the symptom didn’t fix the cause.',
    };
  }
  if (report.quality === 'clean') {
    const what = fixSummary(report.changes);
    return { verdict: 'Approved', tone: 'ok', text: manifest.reviewOpener + ' ' + what.charAt(0).toUpperCase() + what.slice(1) + ', nothing else touched. Ship it.' };
  }
  const notes: string[] = [];
  const downstream = report.changes.filter((c) => !c.allowed && c.kind === 'function').map((c) => siteLabel(c.site));
  if (downstream.length) notes.push('you patched ' + listing(downstream) + ' instead of fixing the cause');
  const side = sideEffectSummary(report.changes);
  if (side) notes.push('the PR also has ' + side);
  if (report.masking.length) notes.push(listing([...new Set(report.masking.map((m) => siteLabel('fn:' + (m.site ?? ''))))]) + ' now hides errors');
  if (report.fixSize > report.sizeLimit) notes.push('it’s ' + plural(report.fixSize, 'token') + ' where ' + report.sizeLimit + ' would do');
  return {
    verdict: 'Approved with comments',
    tone: 'warn',
    text: manifest.reviewOpener + ' A few things though: ' + listing(notes) + '. Approving. Read the debrief.',
  };
}

interface CheckRow {
  name: string;
  kind: string;
  result: string;
  tone: 'ok' | 'warn' | 'bad';
}

function checkRows(report: GradeReport, manifest: PuzzleManifest): CheckRow[] {
  const rows: CheckRow[] = report.checks.map((c) => ({ name: c.name, kind: 'hidden check', result: c.pass ? 'pass' : 'fail', tone: c.pass ? 'ok' : 'bad' }));
  if (report.quality === 'mitigated') return rows;
  const downstream = report.changes.filter((c) => !c.allowed && c.kind === 'function');
  const side = sideEffectSummary(report.changes);
  rows.push(
    {
      name: 'Fix size',
      kind: 'cleanliness',
      result: plural(report.fixSize, 'token') + ', reference is ' + manifest.referenceFixSize,
      tone: report.fixSize <= report.sizeLimit ? 'ok' : 'warn',
    },
    { name: 'Root cause', kind: 'cleanliness', result: downstream.length ? 'patched downstream' : 'fixed at the cause', tone: downstream.length ? 'warn' : 'ok' },
    { name: 'Side effects', kind: 'cleanliness', result: side || 'none', tone: side ? 'warn' : 'ok' },
    { name: 'Error handling', kind: 'cleanliness', result: report.masking.length ? 'hides errors' : 'nothing hidden', tone: report.masking.length ? 'warn' : 'ok' },
  );
  return rows;
}

const TONE_ICON = { ok: 'check', warn: 'warn', bad: 'cross' } as const;

/** Rows of a diff, with the words that changed lit up the way the Sources editor shows them. */
function diffRows(rows: readonly DiffRow[]): Raw[] {
  const words = rowWords(rows);
  return rows.map((row, i) => {
    const parts: (string | Raw)[] = [];
    let at = 0;
    for (const [from, to] of words[i]) {
      parts.push(row.text.slice(at, from), html`<span class="diff-word">${row.text.slice(from, to)}</span>`);
      at = to;
    }
    parts.push(row.text.slice(at));
    return html`<div class="diff-line ${row.kind === '+' ? 'add' : row.kind === '-' ? 'del' : 'ctx'}">${row.kind} ${parts}</div>`;
  });
}

function filesSection(report: GradeReport, manifest: PuzzleManifest): Raw {
  const blocks: Raw[] = [];
  for (const file of report.pr.files) {
    const added = file.hunks.flat().filter((l) => l.kind === '+').length;
    const removed = file.hunks.flat().filter((l) => l.kind === '-').length;
    blocks.push(html`
      <div class="diff-box">
        <div class="diff-head"><span>station/${manifest.folder}/${file.file}</span><span class="diff-stat"><span class="add">+${added}</span> <span class="del">−${removed}</span></span></div>
        <div class="diff-body">
          ${file.hunks.map((hunk, i) => html`${i > 0 ? html`<div class="diff-gap">⋯</div>` : ''}${diffRows(hunk)}`)}
        </div>
      </div>`);
  }
  const changed = report.pr.storage.filter((s) => s.change === 'changed');
  for (const entry of changed) {
    blocks.push(html`
      <div class="diff-box">
        <div class="diff-head"><span>localStorage › ${entry.key}</span><span class="diff-stat">changed</span></div>
        <div class="diff-body">
          ${entry.lines.map((line) => diffRows([
            { kind: '-', text: (line.path ? line.path + ': ' : '') + (line.before ?? '(none)') },
            { kind: '+', text: (line.path ? line.path + ': ' : '') + (line.after ?? '(none)') },
          ]))}
        </div>
      </div>`);
  }
  for (const kind of ['removed', 'added'] as const) {
    const keys = report.pr.storage.filter((s) => s.change === kind);
    if (!keys.length) continue;
    blocks.push(html`
      <div class="diff-box">
        <div class="diff-head"><span>localStorage</span><span class="diff-stat">${plural(keys.length, 'key')} ${kind}</span></div>
        <div class="diff-body">
          ${keys.map((k) => html`<div class="diff-line ${kind === 'removed' ? 'del' : 'add'}">${kind === 'removed' ? '-' : '+'} ${k.key}${kind === 'added' ? ' = ' + (k.lines[0]?.after ?? '') : ''}</div>`)}
        </div>
      </div>`);
  }
  return html`
    <section class="card" aria-labelledby="files-title">
      <div class="card-head"><h2 id="files-title">Files changed</h2><span class="muted small">What the deploy shipped</span></div>
      ${blocks.length
        ? blocks
        : html`<p class="empty-pr">Nothing shipped. Console patches and page edits don’t survive the deploy, so the station restarted with its original code and data.</p>`}
      <p class="muted small">Only saved files and stored data ship. Console changes, page edits and Styles pane rules are left out.</p>
    </section>`;
}

function rankStamp(record: ShiftRecord, big = false): Raw {
  const fired = record.rank === 'Fired' ? ' stamp-fired' : '';
  return html`<span class="stamp${big ? ' stamp-big' : ''} stamp-${record.outcome}${fired}">${record.rank}</span>`;
}

function practiceChip(record: ShiftRecord): Raw | null {
  return record.practice ? html`<span class="chip chip-practice">Practice run, not recorded</span>` : null;
}

export function reviewHtml(ctx: OutcomeContext): Raw {
  const { manifest, record } = ctx;
  const report = record.report!;
  const note = reviewerNote(report, manifest);
  const rows = checkRows(report, manifest);
  const passed = rows.filter((r) => r.tone === 'ok').length;
  const [prType, ...prRest] = manifest.prTitle.split(': ');
  const fixedTests = report.checks.every((c) => c.pass);
  const side = sideEffectSummary(report.changes);
  const downstream = report.changes.some((c) => !c.allowed && c.kind === 'function');
  const cleanParts = [downstream ? 'patched downstream' : '', report.masking.length ? 'hides errors' : '', report.fixSize > report.sizeLimit ? Math.round(report.fixSize / Math.max(1, manifest.referenceFixSize)) + '× the reference' : ''].filter(Boolean);
  const hintMs = report.time.hints * 60_000;
  return html`
    <div class="outcome-screen review-screen">
      ${spaceHtml()}
      ${navHtml({ clockLabel: 'Clock stopped', clock: 'T+' + formatClock(report.time.elapsedMs), clockTone: 'white', right: practiceChip(record) })}
      <main class="page">
        <div class="page-inner">
          <div class="pr-head">
            <div class="pr-meta">
              <span class="verdict tone-${note.tone}">${icon(TONE_ICON[note.tone], 16, 2.2)}${note.verdict}</span>
              <span class="mono muted">PR #${manifest.number}, opened by you</span>
            </div>
            <h1 class="pr-title">${prRest.length ? html`<span class="pr-type">${prType}:</span> ${prRest.join(': ')}` : manifest.prTitle}</h1>
          </div>
          <div class="split">
            <div class="split-main">
              <section class="card" aria-labelledby="checks-title">
                <div class="card-head"><h2 id="checks-title">Checks</h2><span class="mono muted small">${passed} of ${rows.length} passed${rows.length - passed ? ', ' + (rows.length - passed) + ' flagged' : ''}</span></div>
                <ul class="check-list">
                  ${rows.map((r) => html`
                    <li class="check-row" data-tone="${r.tone}">
                      <span class="check-name"><span class="check-icon tone-${r.tone}">${icon(TONE_ICON[r.tone], 16, 2.4)}</span><span>${r.name} <span class="muted small">${r.kind}</span></span></span>
                      <span class="mono check-result tone-${r.tone}">${r.result}</span>
                    </li>`)}
                </ul>
              </section>
              ${filesSection(report, manifest)}
            </div>
            <aside class="split-side">
              <section class="card" aria-labelledby="review-title">
                <h2 id="review-title">Review</h2>
                <div class="reviewer">
                  <span class="avatar" aria-hidden="true">MT</span>
                  <div><div class="reviewer-name">Chief Engineer Mara Toll</div><div class="muted small">${note.verdict}</div></div>
                </div>
                <p class="review-text">${note.text}</p>
              </section>
              <section class="card card-gold" aria-labelledby="grade-title">
                <h2 id="grade-title">Your grade</h2>
                <div class="grade-top">${rankStamp(record)}<span class="grade-band">${QUALITY_LABEL[report.quality]}, in the<br>${report.time.band} band</span></div>
                <div class="grade-rows">
                  <div class="grade-row"><span>Really fixed?</span><span class="tone-${fixedTests ? 'ok' : 'bad'}">${fixedTests ? 'Yes' : 'No, checks failed'}</span></div>
                  ${report.quality === 'mitigated'
                    ? ''
                    : html`
                      <div class="grade-row"><span>No random stuff?</span><span class="tone-${side ? 'warn' : 'ok'}">${side || 'Nothing else touched'}</span></div>
                      <div class="grade-row"><span>Clean fix?</span><span class="tone-${cleanParts.length ? 'warn' : 'ok'}">${cleanParts.join(', ') || 'Yes, at the cause'}</span></div>`}
                  <div class="grade-quality">Quality: <strong>${QUALITY_LABEL[report.quality]}</strong>. ${report.quality === 'mitigated' ? 'Mitigated tops out at Junior.' : 'Clean needs all three.'}</div>
                </div>
                <div class="grade-time mono">
                  <div class="grade-row"><span class="body-font">Clock</span><span>${formatDuration(report.time.elapsedMs)}</span></div>
                  <div class="grade-row"><span class="body-font">Duck hints ×${report.time.hints}</span><span>+${formatDuration(hintMs)}</span></div>
                  <div class="grade-row total"><span class="body-font">Graded time</span><span>${formatDuration(report.time.gradedMs)}</span></div>
                </div>
                <button type="button" class="btn btn-primary btn-sm btn-block" data-debrief>See the debrief</button>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </div>`;
}

/** Draws RANK_MATRIX, the same table rankFor reads, with your cell marked. */
function matrixHtml(record: ShiftRecord): Raw {
  const yourBand = timeBand(gradedMsOf(record));
  const top = RANKS[RANKS.length - 1];
  const cell = (rank: Rank, isYou: boolean, wide = false) =>
    html`<div class="matrix-cell${isYou ? ' you' : ''}${rank === top ? ' top' : ''}${rank === 'Fired' ? ' fired' : ''}${wide ? ' wide' : ''}">${rank}${isYou ? html`<span class="you-tag">you</span>` : ''}</div>`;
  const rows = OUTCOMES.map((outcome) => {
    const ranks = RANK_MATRIX[outcome];
    const yours = record.outcome === outcome;
    // A row with the same rank in every band (won't fix) is one wide cell: speed doesn't matter.
    const flat = ranks.every((rank) => rank === ranks[0]);
    return html`
      <div class="matrix-label">${QUALITY_LABEL[outcome]}</div>
      ${flat ? cell(ranks[0], yours, true) : ranks.map((rank, t) => cell(rank, yours && t === yourBand))}`;
  });
  return html`
    <div class="matrix" role="table" aria-label="Rank by quality and graded time">
      <div></div>${BAND_SHORT.map((b) => html`<div class="matrix-head">${b}</div>`)}
      ${rows}
    </div>`;
}

export function shareText(ctx: OutcomeContext): string {
  const { manifest, record } = ctx;
  const time = record.report ? '  ' + formatDuration(record.report.time.gradedMs) : '';
  return [
    'OOPsie #' + manifest.number + (record.rerun ? ' (rerun)' : '') + '  Station Localhost' + (record.practice ? ' (practice)' : ''),
    manifest.sev + ' ' + manifest.module + '  ' + record.rank + (record.outcome === 'wontfix' ? " (won't fix)" : time),
    'Quality ' + QUALITY_SQUARES[record.outcome] + '  Duck ×' + record.hints,
    GAME_URL,
  ].join('\n');
}

export function debriefHtml(ctx: OutcomeContext, now: number): Raw {
  const { manifest, record, summary } = ctx;
  const report = record.report;
  const outcome = record.outcome;
  const title = {
    clean: 'Incident #' + manifest.number + ' resolved',
    fixed: 'Incident #' + manifest.number + ' resolved',
    mitigated: 'Incident #' + manifest.number + ' mitigated',
    wontfix: 'Incident #' + manifest.number + ' closed as won’t fix',
  }[outcome];
  const lede = {
    clean: manifest.healed + ' Here’s where your fix landed, and how it compares to the Principal fix.',
    fixed: manifest.healed + ' Here’s where your fix landed, and what a Principal engineer would have done.',
    mitigated: 'The symptom cleared on your screen, but the deploy brought the bug back. Here’s what would have fixed it.',
    wontfix: 'The station limps on, and you’re fired until the next page. Here’s what would have fixed it.',
  }[outcome];
  const yourSites = report && report.quality !== 'mitigated' ? report.changes.filter((c) => !c.sideEffect).map((c) => c.site) : [];
  const checksTotal = manifest.hiddenTests.length;
  const nextPage = nextPageAt(now);
  return html`
    <div class="outcome-screen debrief-screen">
      ${spaceHtml()}
      ${navHtml({ clockLabel: 'Next page in', clock: formatClock(nextPage - now), right: html`<button type="button" class="btn btn-ghost btn-nav" data-station>${icon('back', 18)}Back to the station</button>` })}
      <main class="page">
        <div class="page-inner">
          <section class="debrief-hero">
            <div class="debrief-copy">
              ${practiceChip(record)}
              <h1 class="debrief-title">${title}</h1>
              <p class="lede">${lede}</p>
            </div>
            <div class="debrief-rank">
              <div class="duck-sprite float${outcome === 'wontfix' || outcome === 'mitigated' ? '' : ' quack'}" aria-hidden="true">${duckSvg(outcome === 'wontfix' ? 'panic' : outcome === 'mitigated' ? 'calm' : 'happy')}</div>
              <div class="debrief-stamp">
                ${rankStamp(record, true)}
                <span class="mono muted small">${QUALITY_LABEL[outcome]}${report ? ', graded ' + formatDuration(report.time.gradedMs) : ', gave up at ' + formatDuration(record.elapsedMs)}</span>
              </div>
            </div>
          </section>

          <div class="debrief-row">
            <section class="card" aria-labelledby="matrix-title">
              <h2 id="matrix-title">Where you landed</h2>
              <div class="matrix-scroll">${matrixHtml(record)}</div>
              <p class="muted small">One rank per step down in quality or per slower band. Mitigated tops out at Junior, because the bug is still there. Won’t fix is Fired, however fast you give up.</p>
            </section>
            <section class="card card-green" aria-labelledby="principal-title">
              <h2 id="principal-title">${manifest.reference.headline}</h2>
              <div class="diff-box">
                <div class="diff-head"><span>${manifest.reference.where}</span></div>
                <div class="diff-body">
                  ${diffRows(manifest.reference.diff)}
                </div>
              </div>
              <p>${manifest.reference.explanation}</p>
              <div class="chips">
                <span class="chip chip-green">${plural(manifest.referenceFixSize, 'token')}</span>
                <span class="chip chip-green">0 side effects</span>
                <span class="chip chip-green">${checksTotal} of ${checksTotal} checks</span>
              </div>
            </section>
          </div>

          <section class="card" aria-labelledby="trail-title">
            <div class="card-head"><h2 id="trail-title">How the trail ran</h2><span class="muted small">Each clue sat in a different DevTools panel</span></div>
            <ol class="trail">
              ${manifest.trail.map((step) => {
                const yours = step.sites.some((site) => yourSites.includes(site));
                return html`
                  <li class="trail-step${yours ? ' yours' : ''}${step.principal ? ' principal' : ''}">
                    <div class="trail-rail" aria-hidden="true"></div>
                    <div class="trail-card">
                      <span class="mono trail-tool">${step.tool}</span>
                      <span class="trail-title">${step.title}</span>
                      <span class="trail-detail">${step.detail}</span>
                      ${yours || step.principal
                        ? html`<span class="trail-tags">${yours ? html`<span class="tag tag-you">You fixed it here</span>` : ''}${step.principal ? html`<span class="tag tag-principal">Principal fix</span>` : ''}</span>`
                        : ''}
                    </div>
                  </li>`;
              })}
            </ol>
          </section>

          <div class="debrief-cards">
            <section class="card" aria-labelledby="share-title">
              <h2 id="share-title">Share</h2>
              <pre class="share-text" data-share>${shareText(ctx)}</pre>
              <button type="button" class="btn btn-outline" data-copy>${icon('copy', 18)}<span>Copy result</span></button>
            </section>
            <section class="card" aria-labelledby="streak-title">
              <h2 id="streak-title">Streak</h2>
              <div class="streak-big"><span class="pixel gold">${summary.streak}</span><span class="muted">${summary.streak === 1 ? 'day' : 'days'}${summary.streakUp ? ', up 1' : ''}</span></div>
              <div class="shift-bar tall" role="img" aria-label="Last 30 days: green resolved, orange mitigated, red closed as won’t fix, grey missed. Today is outlined.">
                ${summary.last30.map((mark, i) => html`<span class="shift ${mark}${i === 29 ? ' today' : ''}"></span>`)}
              </div>
              <span class="muted small">Last 30 days. Today is outlined.</span>
            </section>
            <section class="card" aria-labelledby="next-title">
              <h2 id="next-title">Next page in</h2>
              <span class="countdown mono" data-countdown>${formatClock(nextPage - now)}</span>
              <p class="muted">Mission Control pages the next incident at midnight, your time. Keep DevTools handy.</p>
            </section>
          </div>
        </div>
      </main>
    </div>`;
}

/** Hooks up buttons and the countdowns. Returns a cleanup function. */
export function wireOutcome(container: HTMLElement, ctx: OutcomeContext, handlers: OutcomeHandlers): () => void {
  container.querySelector('[data-debrief]')?.addEventListener('click', () => {
    play('tap');
    handlers.onDebrief();
  });
  container.querySelectorAll('[data-station]').forEach((button) =>
    button.addEventListener('click', () => {
      play('tap');
      handlers.onStation();
    }),
  );
  const copy = container.querySelector<HTMLButtonElement>('[data-copy]');
  copy?.addEventListener('click', async () => {
    const label = copy.querySelector('span')!;
    try {
      await navigator.clipboard.writeText(shareText(ctx));
      label.textContent = 'Copied';
      play('tap');
    } catch {
      const pre = container.querySelector('[data-share]');
      if (pre) getSelection()?.selectAllChildren(pre);
      label.textContent = 'Press ⌘C to copy';
    }
    setTimeout(() => (label.textContent = 'Copy result'), 2400);
  });
  const timers = [...container.querySelectorAll<HTMLElement>('[data-countdown], .debrief-screen [data-clock]')];
  if (!timers.length) return () => {};
  const tick = () => {
    const left = nextPageAt(Date.now()) - Date.now();
    for (const timer of timers) timer.textContent = formatClock(left);
  };
  const interval = setInterval(tick, 1000);
  return () => clearInterval(interval);
}

/** Plays the stamp sound for a freshly revealed rank: a fanfare for Principal, a buzz for Fired. */
export function announceRank(record: ShiftRecord): void {
  play('stamp');
  if (record.rank === 'Principal') setTimeout(() => play('fanfare'), 220);
  if (record.rank === 'Fired') setTimeout(() => play('fail'), 220);
}

