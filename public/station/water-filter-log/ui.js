// Reclaim's screen. mount() draws the header, the tanks and the dispenser;
// mountFilters() adds the filter panel from the stored log; render() keeps the
// live parts (the next filter change, the sync) up to date.
station.ui = {
  root: null,
  /** The stored filter log, as the panel loaded it. */
  shown: [],

  mount(root) {
    this.root = root;
    const { tanks, rations } = station.config.water;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const poured = rations.poured || {};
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
          '<div class="tank" data-tank="' + escape(tank.id) + '">' +
            '<div class="tank-glass"><div class="tank-fill" style="height: ' + Math.round((tank.litres / tank.capacity) * 100) + '%"></div></div>' +
            '<span class="tank-name">' + escape(tank.label) + '</span>' +
            '<span class="tank-level">' + tank.litres + ' of ' + tank.capacity + ' L</span>' +
          '</div>').join('') +
      '</section>' +
      '<section class="dispenser"><h2>Coffee today</h2><ul>' +
        Object.keys(poured).map((who) => '<li>' + escape(who) + ' · ' + poured[who] + ' of ' + rations.coffeePerDay + '</li>').join('') +
      '</ul></section>' +
      '<section class="filters"></section>';
  },

  // The filter panel: the log of filter changes, and the next one Earth has planned.
  mountFilters() {
    const log = station.water.loadLog();
    this.root.querySelector('.filters').innerHTML =
      '<h2>Filters</h2>' +
      '<ol class="filter-log"></ol>' +
      '<div class="next-change">Asking Earth for the next filter change…</div>';
    this.shown = log;
    this.render();
  },

  render() {
    const water = station.water;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const list = this.root.querySelector('.filter-log');
    if (!list) return;
    const log = [...this.shown, ...water.added];
    list.innerHTML = log.length
      ? log.map((change) => '<li>' + escape(change.at) + ' · filter ' + escape(change.filter) + (change.note ? ' · ' + escape(change.note) : '') + '</li>').join('')
      : '<li class="empty">No filter changes logged yet</li>';
    const card = this.root.querySelector('.next-change');
    if (water.next) {
      card.dataset.filter = water.next.filter;
      card.innerHTML =
        '<span class="label">Next filter change</span>' +
        '<strong>' + escape(water.next.filter) + ' · due ' + escape(water.next.due) + '</strong>' +
        '<span class="ack">' + (water.acknowledged ? 'Confirmed with Earth' : 'Not confirmed yet') + '</span>';
    }
    this.root.dataset.status = water.next && water.synced ? 'ok' : 'broken';
  },
};
