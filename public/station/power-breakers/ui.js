// Gridline's screen, yellow-green on slate. mount() draws it once; render() redraws
// the live part from station.power and station.checklist.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.dataset.view = station.config.power.view;
    root.innerHTML = '<div class="live"></div>';
    root.addEventListener('click', (event) => {
      if (event.target.closest('.checklist-btn')) {
        station.checklist.verify().catch((error) => console.warn('gridline › ' + error.message));
      }
    });
    this.render();
  },

  // Minutes from one station time ("14:08") to another, wrapping past midnight.
  minutesBetween(from, to) {
    const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    return (minutes(to) - minutes(from) + 1440) % 1440;
  },

  renderHTML() {
    const power = station.power;
    const grid = power.grid;
    const { names, eclipseBreakers, allBreakers } = station.config.power;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

    const head =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 6 13 27h10l-3 15 15-22H25z"/></svg>' +
          '<div><h1>Gridline</h1><p>Power, Station Localhost</p></div>' +
        '</div>' +
        '<p class="sky" data-sky="' + (grid ? 'sun' : 'unknown') + '">' + (grid ? 'Sunlit · charging' : 'Grid state unknown') + '</p>' +
      '</header>';
    if (!grid) return head + '<p class="waiting">Reading the grid from Earth…</p>';

    const battery = Math.max(0, Math.min(100, grid.battery));
    // A breaker on one side and the feed it carries on the other, row for row: a name, then its state.
    const breakers = eclipseBreakers.map((id) => {
      const done = power.prepared[id];
      return (
        '<li class="breaker" data-breaker="' + escape(id) + '" data-prepared="' + (done ? 'closed' : 'pending') + '">' +
          '<span class="row-name"><span class="breaker-id">' + escape(id) + '</span> ' + escape(names[id] || id) + '</span>' +
          '<span class="row-state"><span class="pill">' + (done ? 'closed ✓' : 'checking…') + '</span></span>' +
        '</li>'
      );
    }).join('');
    const feeds = eclipseBreakers.map((id) => {
      const reading = power.readings[id];
      const feed = !reading ? 'unknown' : reading.closed ? 'on' : 'off';
      return (
        '<li class="feed" data-breaker="' + escape(id) + '" data-feed="' + feed + '">' +
          '<span class="row-name">' + escape(reading ? reading.feed : id) + '</span>' +
          '<span class="row-state"><span class="pill">' + (feed === 'unknown' ? '…' : feed.toUpperCase()) + '</span>' +
            '<span class="feed-amps">' + (reading ? reading.amps + ' A' : '') + '</span></span>' +
        '</li>'
      );
    }).join('');
    const checked = station.checklist.results;
    const closedCount = checked ? allBreakers.filter((id) => checked[id]).length : 0;
    const readiness = { pending: 'Waiting for Earth', confirmed: 'Confirmed', rejected: 'Rejected' }[power.ready];

    return (
      head +
      '<section class="tiles">' +
        '<div class="tile">' +
          '<span class="label">Battery</span><span class="value">' + battery + '%</span>' +
          '<span class="bar"><span class="bar-fill" style="width: ' + battery + '%"></span></span>' +
        '</div>' +
        '<div class="tile">' +
          '<span class="label">Solar</span><span class="value">' + grid.solarKw.toFixed(1) + ' kW</span>' +
          '<span class="sub">In full sun</span>' +
        '</div>' +
        '<div class="tile">' +
          '<span class="label">Next eclipse</span><span class="value">' + escape(grid.eclipse.starts) + ' UTC</span>' +
          '<span class="sub">in ' + this.minutesBetween(grid.at, grid.eclipse.starts) + ' min</span>' +
        '</div>' +
      '</section>' +
      '<div class="panels">' +
        '<section class="breakers-panel">' +
          '<div class="panel-head"><h2>Breakers</h2><span class="label">Gridline says</span></div>' +
          '<ul class="breakers">' + breakers + '</ul>' +
        '</section>' +
        '<section class="feeds-panel">' +
          '<div class="panel-head"><h2>Feeds</h2><span class="label">Earth reads</span></div>' +
          '<ul class="feeds">' + feeds + '</ul>' +
        '</section>' +
      '</div>' +
      '<section class="readiness" data-ready="' + power.ready + '">' +
        '<p>Eclipse readiness · ' + escape(grid.eclipse.id) + ' at ' + escape(grid.eclipse.starts) + ' UTC</p>' +
        '<strong>' + readiness + '</strong>' +
      '</section>' +
      '<section class="checklist">' +
        '<p>Night checklist · <span class="checklist-result">' +
          (checked ? closedCount + ' of ' + allBreakers.length + ' breakers closed ✓' : 'not run tonight') + '</span></p>' +
        '<button type="button" class="checklist-btn">Run checklist</button>' +
      '</section>'
    );
  },

  render() {
    const power = station.power;
    // Green once Earth reads every breaker on the eclipse list closed, and has confirmed the station is ready.
    const fed = station.config.power.eclipseBreakers.every((id) => power.readings[id] && power.readings[id].closed);
    this.root.dataset.status = fed && power.ready === 'confirmed' ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
