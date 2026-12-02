// Gridline's screen, yellow-green on slate. mount() draws it once; render() redraws
// the live part from station.power: the alert banner, the alerts, and the breakers.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.dataset.view = station.config.power.view;
    root.innerHTML = '<div class="live"></div>';
    // Manual control: one button per breaker. While it's locked, the buttons are greyed out.
    root.addEventListener('click', (event) => {
      const button = event.target.closest('.breaker-btn');
      if (!button || button.disabled) return;
      station.power.toggle(button.dataset.breaker);
    });
    this.render();
  },

  renderHTML(locked) {
    const power = station.power;
    const state = power.state;
    const { names } = station.config.power;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

    const head =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 6 13 27h10l-3 15 15-22H25z"/></svg>' +
          '<div><h1>Gridline</h1><p>Power, Station Localhost</p></div>' +
        '</div>' +
        '<p class="sky" data-sky="' + (state ? 'sun' : 'unknown') + '">' + (state ? 'Sunlit · charging' : 'Grid state unknown') + '</p>' +
      '</header>';
    if (!state) return head + '<p class="waiting">Reading the grid from Earth…</p>';

    const battery = Math.max(0, Math.min(100, state.battery));
    const alerts = state.alerts.length
      ? state.alerts.map((alert) => '<li class="alert-item">' + escape(alert.id) + ' · ' + escape(alert.text) + '</li>').join('')
      : '<li class="empty">No alerts</li>';
    const breakers = power.breakers.map((breaker) =>
      '<li class="breaker" data-closed="' + breaker.closed + '">' +
        '<span class="breaker-id">' + escape(breaker.id) + '</span>' +
        '<span class="breaker-name">' + escape(names[breaker.id] || breaker.id) + '</span>' +
        '<span class="breaker-state">' + (breaker.closed ? 'closed' : 'open') + '</span>' +
        '<button type="button" class="breaker-btn" data-breaker="' + escape(breaker.id) + '"' + (locked ? ' disabled' : '') + '>' +
          (breaker.closed ? 'Open' : 'Close') + '</button>' +
      '</li>').join('');
    const status = power.status;

    return (
      head +
      (locked ? '<p class="alert-banner" role="alert">⚠ Grid alerts active · manual control locked</p>' : '') +
      '<section class="tiles">' +
        '<div class="tile">' +
          '<span class="label">Battery</span><span class="value">' + battery + '%</span>' +
          '<span class="bar"><span class="bar-fill" style="width: ' + battery + '%"></span></span>' +
        '</div>' +
        '<div class="tile">' +
          '<span class="label">Solar</span><span class="value">' + state.solarKw.toFixed(1) + ' kW</span>' +
          '<span class="sub">In full sun</span>' +
        '</div>' +
        '<div class="tile" data-report="' + (status ? (status.confirmed ? 'confirmed' : 'rejected') : 'pending') + '">' +
          '<span class="label">Grid report</span><span class="value">' + (status ? (status.grid === 'degraded' ? 'Degraded' : 'Nominal') : '…') + '</span>' +
          '<span class="sub">' + (status ? (status.confirmed ? 'Confirmed by Earth' : 'Rejected by Earth') : 'Reporting to Earth') + '</span>' +
        '</div>' +
      '</section>' +
      '<section class="alerts-panel">' +
        '<div class="panel-head"><h2>Alerts</h2><span class="label">' + escape(state.at) + ' UTC</span></div>' +
        '<ul class="alerts" data-count="' + state.alerts.length + '">' + alerts + '</ul>' +
      '</section>' +
      '<section class="breakers-panel" data-locked="' + locked + '">' +
        '<div class="panel-head"><h2>Breakers</h2><span class="label">Manual control' + (locked ? ' · locked' : '') + '</span></div>' +
        '<ul class="breakers">' + breakers + '</ul>' +
      '</section>'
    );
  },

  render() {
    const power = station.power;
    // Manual control locks while the grid has alerts.
    const locked = !!power.state && power.hasAlerts(power.state);
    this.root.dataset.status = power.status && power.status.confirmed && !locked ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML(locked);
  },
};
