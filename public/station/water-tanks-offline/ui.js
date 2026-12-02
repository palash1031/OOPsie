// Reclaim's screen. mount() draws the frame once; render() fills in the tanks,
// the filter schedule and the dispenser as Earth answers, or says what it couldn't reach.
station.ui = {
  root: null,
  /** What couldn't reach Earth, by part: 'tanks', 'schedule' or 'dispenser'. */
  errors: {},

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  mount(root) {
    this.root = root;
    root.dataset.status = 'broken';
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 7c7 9 12 16 12 22a12 12 0 0 1-24 0c0-6 5-13 12-22z"/><path d="M18 30a6 6 0 0 0 6 6"/></svg>' +
          '<div><h1>Reclaim</h1><p>Water Recycling, Station Localhost</p></div>' +
        '</div>' +
        '<p class="loop"></p>' +
      '</header>' +
      '<section class="tanks"></section>' +
      '<section class="schedule"></section>' +
      '<section class="dispenser"></section>';
    this.render();
  },

  render() {
    const water = station.water;
    const { tanks, crew } = station.config.water;

    // The loop's figure comes with the tank readings: no readings, no figure.
    this.root.querySelector('.loop').textContent = water.recovered === null ? 'Water loop —' : 'Water loop ' + water.recovered + '% recovered';

    const tankState = water.levels ? 'ok' : this.errors.tanks ? 'unreachable' : 'reading';
    const tiles = this.root.querySelector('.tanks');
    tiles.dataset.state = tankState;
    tiles.innerHTML = tanks
      .map((tank) => {
        const level = water.levels && water.levels[tank.id];
        return (
          '<div class="tank" data-tank="' + this.escape(tank.id) + '">' +
            '<div class="tank-glass"><div class="tank-fill" style="height: ' + (level ? Math.round((level.litres / level.capacity) * 100) : 0) + '%"></div></div>' +
            '<span class="tank-name">' + this.escape(tank.label) + '</span>' +
            '<span class="tank-level">' +
              (level ? level.litres + ' of ' + level.capacity + ' L' : tankState === 'unreachable' ? 'Unreachable' : 'Reading…') +
            '</span>' +
          '</div>'
        );
      })
      .join('');

    const schedule = this.root.querySelector('.schedule');
    schedule.innerHTML =
      '<span class="label">Next filter change</span>' +
      (water.schedule
        ? '<strong>' + this.escape(water.schedule.filter) + ' · due ' + this.escape(water.schedule.due) + '</strong>'
        : '<strong>' + (this.errors.schedule ? 'Unavailable' : 'Asking Earth…') + '</strong>');

    const poured = water.queue.every((order) => order.status === 'poured');
    const state = this.errors.dispenser ? 'offline' : poured ? 'ready' : 'starting';
    const dispenser = this.root.querySelector('.dispenser');
    dispenser.dataset.state = state;
    dispenser.innerHTML =
      '<div class="panel-top"><h2>Dispenser</h2><span class="state">' + { offline: 'Offline', starting: 'Warming up', ready: 'Ready' }[state] + '</span></div>' +
      '<ol class="queue">' +
        water.queue.map((order) =>
          '<li data-order="' + this.escape(order.id) + '" data-status="' + order.status + '">' +
            this.escape(crew[order.crew] || order.crew) + ' · ' + this.escape(order.drink.charAt(0).toUpperCase() + order.drink.slice(1)) + ' ' + order.ml + ' ml · ' +
            '<span class="verdict">' + (order.status === 'poured' ? 'Poured' : 'Waiting') + '</span>' +
          '</li>').join('') +
      '</ol>';

    this.root.dataset.status = tankState === 'ok' && water.schedule && state === 'ready' ? 'ok' : 'broken';
  },
};
