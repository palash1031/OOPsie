// Reclaim's screen. mount() draws the header, the tanks and the two panels once;
// render() fills in the dispenser's queue and the EVA hydration plan as they change.
station.ui = {
  root: null,

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  mount(root) {
    this.root = root;
    const { tanks } = station.config.water;
    root.dataset.status = 'broken';
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 7c7 9 12 16 12 22a12 12 0 0 1-24 0c0-6 5-13 12-22z"/><path d="M18 30a6 6 0 0 0 6 6"/></svg>' +
          '<div><h1>Reclaim</h1><p>Water Recycling, Station Localhost</p></div>' +
        '</div>' +
        '<p class="loop">Water loop 93% recovered</p>' +
      '</header>' +
      '<section class="tanks">' +
        tanks.map((tank) =>
          '<div class="tank" data-tank="' + this.escape(tank.id) + '">' +
            '<div class="tank-glass"><div class="tank-fill" style="height: ' + Math.round((tank.litres / tank.capacity) * 100) + '%"></div></div>' +
            '<span class="tank-name">' + this.escape(tank.label) + '</span>' +
            '<span class="tank-level">' + tank.litres + ' of ' + tank.capacity + ' L</span>' +
          '</div>').join('') +
      '</section>' +
      '<section class="dispenser"></section>' +
      '<section class="eva"></section>';
    this.render();
  },

  render() {
    const water = station.water;
    const hydration = station.hydration;
    const { crew, eva } = station.config.water;
    const name = (id) => this.escape(crew[id] || id);
    const drink = (kind) => kind.charAt(0).toUpperCase() + kind.slice(1);

    const waiting = water.queue.some((order) => order.status === 'waiting');
    const state = water.locked ? 'locked' : waiting ? 'starting' : 'ready';
    const dispenser = this.root.querySelector('.dispenser');
    dispenser.dataset.state = state;
    dispenser.innerHTML =
      '<div class="panel-top"><h2>Dispenser</h2><span class="state">' + { locked: 'Locked', starting: 'Warming up', ready: 'Ready' }[state] + '</span></div>' +
      '<ol class="queue">' +
        water.queue.map((order) =>
          '<li data-order="' + this.escape(order.id) + '" data-status="' + order.status + '">' +
            name(order.crew) + ' · ' + this.escape(drink(order.drink)) + ' ' + order.ml + ' ml · ' +
            '<span class="verdict">' +
              (order.status === 'refused' ? 'Refused: ' + this.escape(order.reason) : order.status === 'poured' ? 'Poured' : 'Waiting') +
            '</span>' +
          '</li>').join('') +
      '</ol>';

    const panel = this.root.querySelector('.eva');
    const lines = hydration.lines.length ? hydration.lines : eva.crew.map((line) => ({ crew: line.crew, needs: line.ml, ml: null }));
    panel.dataset.plan = hydration.status;
    panel.innerHTML =
      '<div class="panel-top"><h2>EVA hydration plan</h2><span class="label">' + this.escape(eva.id) + '</span></div>' +
      '<ul class="bags">' +
        lines.map((line) =>
          '<li>' + name(line.crew) + ' · drink bag ' + (line.ml === null ? '…' : line.ml) + ' of ' + line.needs + ' ml</li>').join('') +
      '</ul>' +
      '<p class="verdict">' +
        (hydration.status === 'approved' ? 'Approved by the flight surgeon'
          : hydration.status === 'rejected' ? 'Not approved: ' + this.escape(hydration.error)
          : 'Waiting for the flight surgeon') +
      '</p>';

    const poured = water.queue.every((order) => order.status === 'poured');
    this.root.dataset.status = poured && hydration.status === 'approved' ? 'ok' : 'broken';
  },
};
