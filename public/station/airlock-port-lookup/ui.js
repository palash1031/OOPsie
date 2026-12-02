// Dockmaster's screen. mount() draws the frame once; render() updates the port map,
// the next arrival's card and its berth from station.dock.
station.ui = {
  root: null,

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  mount(root) {
    this.root = root;
    const { arriving } = station.config.dock;
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="7"/><path d="M24 9v8M24 31v8M9 24h8M31 24h8"/></svg>' +
          '<div><h1>Dockmaster</h1><p>Airlock &amp; Docking, Station Localhost</p></div>' +
        '</div>' +
        '<p class="next-arrival">Next arrival <span>' + this.escape(arriving) + '</span></p>' +
      '</header>' +
      '<section class="ports"><h2>Ports</h2><ul class="port-map"></ul></section>' +
      '<section class="arrival">' +
        '<h2>Next arrival</h2>' +
        '<p class="arrival-line"></p>' +
        '<p class="lookup" data-state="pending">Looking up the port…</p>' +
        '<p class="berth-status" data-state="pending">Berth not assigned yet</p>' +
      '</section>';
    this.render();
  },

  render() {
    const dock = station.dock;
    const { arriving } = station.config.dock;
    const assigned = dock.assignments[arriving];
    this.root.dataset.status = dock.lookup === 'found' && dock.berth === 'assigned' ? 'ok' : 'broken';

    this.root.querySelector('.port-map').innerHTML = dock.ports
      .map((port) => {
        const inbound = dock.port && dock.port.id === port.id && dock.berth === 'assigned';
        const state = port.occupant ? 'taken' : inbound ? 'inbound' : 'free';
        const who = port.occupant ? port.occupant + ' docked' : inbound ? arriving + ' inbound' : 'free';
        return (
          '<li data-state="' + state + '">' +
            '<b>' + this.escape(port.id) + '</b><span class="berth">' + this.escape(port.berth) + '</span><span class="who">' + this.escape(who) + '</span>' +
          '</li>'
        );
      })
      .join('');

    this.root.querySelector('.arrival-line').innerHTML =
      '<b>' + this.escape(arriving) + '</b> · assigned to <span class="assigned">' + this.escape(assigned || 'no port') + '</span>';

    const lookup = this.root.querySelector('.lookup');
    lookup.dataset.state = dock.lookup;
    lookup.textContent =
      dock.lookup === 'found'
        ? 'On Earth’s map: ' + dock.port.id + ', ' + dock.port.berth + ', ' + (dock.port.occupant ? 'taken' : 'free')
        : dock.lookup === 'failed'
          ? 'Port lookup failed'
          : 'Looking up the port…';

    const berth = this.root.querySelector('.berth-status');
    berth.dataset.state = dock.berth;
    berth.textContent = dock.berth === 'assigned' ? 'Berth assigned' : dock.berth === 'rejected' ? 'Berth not assigned' : 'Berth not assigned yet';
  },
};
