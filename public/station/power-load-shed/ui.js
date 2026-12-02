// Gridline's screen, yellow-green on slate. mount() draws it once; render()
// redraws the live part from station.power and station.breakers after every sync.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.dataset.view = station.config.power.view;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  renderHTML() {
    const power = station.power;
    const grid = power.state;
    const { labels } = station.config.power;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const kw = (value) => value.toFixed(1) + ' kW';
    const lock = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    const verdict = { pending: 'Waiting for Earth', confirmed: 'Confirmed', rejected: 'Rejected' };

    const head =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 6 13 27h10l-3 15 15-22H25z"/></svg>' +
          '<div><h1>Gridline</h1><p>Power, Station Localhost</p></div>' +
        '</div>' +
        '<p class="sky" data-sky="' + (grid ? (grid.eclipse ? 'eclipse' : 'sun') : 'unknown') + '">' +
          (grid ? (grid.eclipse ? 'Eclipse · on battery' : 'Sunlit · charging') : 'Grid state unknown') + '</p>' +
      '</header>';
    if (!grid) return head + '<p class="waiting">Reading the grid from Earth…</p>';

    const shed = (load) => power.shedding.includes(load.id);
    const demand = grid.loads.reduce((sum, load) => sum + load.kw, 0);
    const draw = grid.loads.filter((load) => !shed(load)).reduce((sum, load) => sum + load.kw, 0);
    const battery = Math.max(0, Math.min(100, grid.battery));

    const rows = grid.loads.map((load) => {
      const state = !grid.eclipse ? 'on' : shed(load) ? 'shed' : 'protected';
      const locked = station.breakers.locked.includes(load.id);
      return (
        '<li class="load" data-load="' + escape(load.id) + '" data-state="' + state + '">' +
          '<span class="load-name">' + escape(labels[load.id] || load.name) + '</span>' +
          '<span class="load-kw">' + kw(load.kw) + '</span>' +
          '<span class="load-state">' + state + '</span>' +
          '<span class="load-lock">' + (locked ? lock + 'locked' : '') + '</span>' +
        '</li>'
      );
    }).join('');

    return (
      head +
      '<section class="tiles">' +
        '<div class="tile">' +
          '<span class="label">Battery</span><span class="value">' + battery + '%</span>' +
          '<span class="bar"><span class="bar-fill" style="width: ' + battery + '%"></span></span>' +
        '</div>' +
        '<div class="tile">' +
          '<span class="label">Solar</span><span class="value">' + kw(grid.solarKw) + '</span>' +
          '<span class="sub">' + (grid.eclipse ? 'Sunrise ' + escape(grid.sunrise) + ' UTC' : 'In full sun') + '</span>' +
        '</div>' +
        '<div class="tile">' +
          '<span class="label">Draw</span><span class="value">' + kw(draw) + '</span>' +
          '<span class="sub">of ' + kw(demand) + ' demand</span>' +
        '</div>' +
      '</section>' +
      '<section class="loads-panel">' +
        '<div class="panel-head"><h2>Loads</h2><span class="label">' + (grid.eclipse ? 'Eclipse plan, until sunrise' : 'All on') + '</span></div>' +
        '<ul class="loads">' + rows + '</ul>' +
        (grid.eclipse
          ? '<dl class="signoff">' +
              '<div data-signoff="' + power.planStatus + '"><dt>Shed plan</dt><dd>' + verdict[power.planStatus] + '</dd></div>' +
              '<div data-signoff="' + station.breakers.status + '"><dt>Breaker locks</dt><dd>' + verdict[station.breakers.status] + '</dd></div>' +
            '</dl>'
          : '') +
      '</section>'
    );
  },

  render() {
    const settled = station.power.planStatus === 'confirmed' && station.breakers.status === 'confirmed';
    this.root.dataset.status = settled || (station.power.state && !station.power.state.eclipse) ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
