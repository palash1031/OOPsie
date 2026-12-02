// Dockmaster's screen. mount() draws the frame once; render() updates the suit's
// telemetry and the hatch log from station.eva and station.dock.
station.ui = {
  root: null,

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  /** TOLL → Toll, outer → Outer. */
  name(word) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  },

  mount(root) {
    this.root = root;
    const { readings } = station.config.eva;
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="7"/><path d="M24 9v8M24 31v8M9 24h8M31 24h8"/></svg>' +
          '<div><h1>Dockmaster</h1><p>Airlock &amp; Docking, Station Localhost</p></div>' +
        '</div>' +
        '<p class="eva-pill">EVA in progress</p>' +
      '</header>' +
      '<section class="eva">' +
        '<h2>EVA suits</h2>' +
        '<p class="suit-line"><b class="suit-name"></b> · <span class="telemetry" data-state="pending">connecting…</span></p>' +
        '<dl class="readings">' +
          '<div><dt>O₂</dt><dd>' + readings.o2 + '%</dd></div>' +
          '<div><dt>CO₂</dt><dd>' + readings.co2 + '%</dd></div>' +
          '<div><dt>Suit</dt><dd>' + readings.kPa + ' kPa</dd></div>' +
        '</dl>' +
      '</section>' +
      '<section class="hatch-log">' +
        '<h2>Hatch log</h2>' +
        '<ul class="events">' +
          station.config.dock.events
            .map((e) => '<li>' + this.escape(this.name(e.hatch)) + ' hatch · ' + this.escape(e.event) + ' · ' + this.escape(this.name(e.crew)) + '</li>')
            .join('') +
        '</ul>' +
        '<p class="log-status" data-state="pending">Syncing…</p>' +
      '</section>';
    this.render();
  },

  render() {
    const eva = station.eva;
    const dock = station.dock;
    this.root.dataset.status = eva.state === 'live' && dock.hatchLog === 'synced' ? 'ok' : 'broken';

    const owner = eva.owner();
    this.root.querySelector('.suit-name').textContent = station.config.eva.suit + (owner ? ' (' + this.name(owner) + ')' : '');
    const telemetry = this.root.querySelector('.telemetry');
    telemetry.dataset.state = eva.state;
    telemetry.textContent =
      eva.state === 'live'
        ? 'telemetry live'
        : eva.state === 'rejected'
          ? 'telemetry rejected' + (eva.rejected > 1 ? ' · retry ' + (eva.rejected - 1) : '')
          : 'connecting…';

    const log = this.root.querySelector('.log-status');
    log.dataset.state = dock.hatchLog;
    log.textContent = dock.hatchLog === 'synced' ? 'Synced with Earth' : dock.hatchLog === 'rejected' ? 'Not synced' : 'Syncing…';
  },
};
