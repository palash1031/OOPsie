// Dockmaster's screen. mount() draws it once, with the hatch, the suit locker and
// the lockdown that covers both while the hatch is locked down. render() updates
// it from station.dock, then the screen tests itself: can the crew reach the buttons?
station.ui = {
  root: null,
  testing: false,

  mount(root) {
    this.root = root;
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="7"/><path d="M24 9v8M24 31v8M9 24h8M31 24h8"/></svg>' +
          '<div><h1>Dockmaster</h1><p>Airlock &amp; Docking, Station Localhost</p></div>' +
        '</div>' +
        '<p class="pressure" data-pressure="pending">Pressure check pending</p>' +
      '</header>' +
      '<div class="bay">' +
        '<section class="hatch">' +
          '<h2>Outer hatch</h2>' +
          '<p class="hatch-state">Sealed · 101.3 kPa both sides</p>' +
          '<button type="button" class="cycle-btn">Cycle airlock</button>' +
          '<p class="hatch-log"></p>' +
        '</section>' +
        '<section class="locker">' +
          '<h2>EVA suits</h2>' +
          '<ul class="suits"></ul>' +
          '<button type="button" class="suit-btn">Check out a suit</button>' +
        '</section>' +
        '<div class="lockdown"><span>HATCH LOCKDOWN · pressure check pending</span></div>' +
      '</div>' +
      '<section class="ports"><h2>Ports and arrivals</h2><ul class="port-list"></ul></section>';
    root.querySelector('.cycle-btn').addEventListener('click', () => station.dock.cycle());
    root.querySelector('.suit-btn').addEventListener('click', () => station.dock.checkOutSuit());
    this.render();
  },

  render() {
    const dock = station.dock;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const overlay = this.root.querySelector('.lockdown');
    overlay.hidden = !dock.locked;
    if (dock.locked) this.root.dataset.status = 'broken';

    const pressure = this.root.querySelector('.pressure');
    pressure.dataset.pressure = dock.pressure ? (dock.pressure.ok ? 'passed' : 'failed') : 'pending';
    pressure.textContent = dock.pressure ? (dock.pressure.ok ? 'Pressure check passed ' : 'Pressure check failed ') + dock.pressure.at : 'Pressure check pending';
    this.root.querySelector('.hatch-log').textContent = dock.lastCycle ? 'Cycled at ' + dock.lastCycle + ', ' + dock.cycles + ' this shift' : 'Not cycled this shift';

    const suits = dock.suits();
    this.root.querySelector('.suits').innerHTML = suits
      .map((suit) => '<li data-free="' + !suit.owner + '">' + escape(suit.id) + ' · ' + (suit.owner ? 'with ' + escape(suit.owner) : 'ready') + '</li>')
      .join('');
    this.root.querySelector('.suit-btn').disabled = !suits.some((suit) => !suit.owner);

    const { ports, arrivals } = station.config.dock;
    this.root.querySelector('.port-list').innerHTML =
      ports.map((port) => '<li>' + escape(port.id) + ' · ' + escape(port.berth) + ' · ' + (port.occupant ? escape(port.occupant) + ' docked' : 'free') + '</li>').join('') +
      arrivals.map((craft) => '<li class="arrival">' + escape(craft.craft) + ' from ' + escape(craft.from) + ' · due ' + escape(craft.due) + '</li>').join('');

    // One self-test per frame, however many renders asked for it.
    if (!this.testing) {
      this.testing = true;
      requestAnimationFrame(() => {
        this.testing = false;
        this.selfTest();
      });
    }
  },

  // Once the lockdown lifts, checks that a crew tap would reach each button, the way the hatch's own panel does.
  selfTest() {
    if (station.dock.locked) return;
    const covered = [];
    for (const [selector, name] of [['.cycle-btn', 'Cycle airlock'], ['.suit-btn', 'Check out a suit']]) {
      const button = this.root.querySelector(selector);
      const box = button.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      if (!box.width || x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue; // out of view: can't tell
      const hit = document.elementFromPoint(x, y);
      if (hit && this.root.contains(hit) && !button.contains(hit)) {
        covered.push(name + ' is covered by ' + hit.tagName.toLowerCase() + (hit.classList[0] ? '.' + hit.classList[0] : ''));
      }
    }
    this.root.dataset.status = covered.length ? 'broken' : 'ok';
    for (const finding of covered) console.warn('dockmaster › self-test: ' + finding);
  },
};
