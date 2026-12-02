// Gridline's screen, yellow-green on slate. mount() draws it once; render() redraws
// the live part from station.power: the grid, the eclipse timeline and the charge plan.
station.ui = {
  root: null,
  /** The timeline's width: five hours from station time. */
  windowMinutes: 300,

  mount(root) {
    this.root = root;
    root.dataset.view = station.config.power.view;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  // Minutes from one station time ("14:18") to another, wrapping past midnight.
  minutesBetween(from, to) {
    const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    return (minutes(to) - minutes(from) + 1440) % 1440;
  },

  renderHTML() {
    const power = station.power;
    const grid = power.grid;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const span = (minutes) => (minutes >= 60 ? Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min' : minutes + ' min');

    const head =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 6 13 27h10l-3 15 15-22H25z"/></svg>' +
          '<div><h1>Gridline</h1><p>Power, Station Localhost</p></div>' +
        '</div>' +
        '<p class="sky" data-sky="' + (grid ? 'sun' : 'unknown') + '">' + (grid ? 'Sunlit · charging' : 'Grid state unknown') + '</p>' +
      '</header>';
    if (!grid) return head + '<p class="waiting">Reading the grid from Earth…</p>';

    const eclipses = power.upcoming;
    const known = Array.isArray(eclipses) && eclipses.length > 0;
    const next = known ? eclipses[0] : null;
    const battery = Math.max(0, Math.min(100, grid.battery));

    let timeline;
    if (eclipses === null) {
      timeline = '<p class="timeline-note">Asking Earth for the eclipse schedule…</p>';
    } else if (!known) {
      timeline = '<p class="timeline-note">No eclipse data. Batteries unmanaged</p>';
    } else {
      const blocks = eclipses.map((eclipse) => {
        const left = (this.minutesBetween(grid.at, eclipse.starts) / this.windowMinutes) * 100;
        const width = (this.minutesBetween(eclipse.starts, eclipse.ends) / this.windowMinutes) * 100;
        return '<span class="shadow" style="left: ' + left.toFixed(1) + '%; width: ' + Math.min(width, 100 - left).toFixed(1) + '%">' + escape(eclipse.id) + '</span>';
      }).join('');
      const rows = eclipses.map((eclipse) =>
        '<li class="eclipse" data-eclipse="' + escape(eclipse.id) + '">' +
          '<span class="eclipse-id">' + escape(eclipse.id) + '</span>' +
          '<span class="eclipse-time">' + escape(eclipse.starts) + '–' + escape(eclipse.ends) + ' UTC</span>' +
          '<span class="eclipse-in">in ' + span(this.minutesBetween(grid.at, eclipse.starts)) + '</span>' +
        '</li>').join('');
      timeline = '<div class="strip"><span class="strip-now"></span>' + blocks + '</div><ol class="eclipses">' + rows + '</ol>';
    }

    const plan = {
      pending: ['Waiting for Earth', 'Sending the plan to Earth…'],
      confirmed: ['Confirmed', 'Battery full by ' + escape(power.fullBy) + ' UTC, before the next eclipse.'],
      rejected: ['Rejected', 'Earth turned the plan down.'],
    }[power.planStatus];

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
        '<div class="tile" data-next="' + (next ? 'known' : 'unknown') + '">' +
          '<span class="label">Next eclipse</span><span class="value">' + (next ? escape(next.starts) + ' UTC' : '--:--') + '</span>' +
          '<span class="sub">' + (next ? 'in ' + span(this.minutesBetween(grid.at, next.starts)) : 'Unknown') + '</span>' +
        '</div>' +
      '</section>' +
      '<section class="timeline" data-eclipses="' + (eclipses === null ? 'pending' : known ? eclipses.length : 'none') + '">' +
        '<div class="panel-head"><h2>Eclipse timeline</h2><span class="label">' + escape(grid.at) + ' UTC → next 5 h</span></div>' +
        timeline +
      '</section>' +
      '<section class="plan" data-plan="' + power.planStatus + '">' +
        '<div class="panel-head"><h2>Charge plan</h2><span class="plan-status">' + plan[0] + '</span></div>' +
        '<p class="plan-text">' + plan[1] + '</p>' +
      '</section>'
    );
  },

  render() {
    const power = station.power;
    this.root.dataset.status = power.planStatus === 'confirmed' ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
