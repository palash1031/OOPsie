// Dockmaster's screen. mount() draws the frame once; render() updates the gauge,
// the outer hatch's interlock and the EVA prep from station.dock and station.eva.
station.ui = {
  root: null,

  /** TOLL → Toll. */
  name(word) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  },

  mount(root) {
    this.root = root;
    const { crew, suit } = station.config.eva;
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="7"/><path d="M24 9v8M24 31v8M9 24h8M31 24h8"/></svg>' +
          '<div><h1>Dockmaster</h1><p>Airlock &amp; Docking, Station Localhost</p></div>' +
        '</div>' +
        '<p class="eva-pill">EVA: ' + this.name(crew) + ', ' + suit + '</p>' +
      '</header>' +
      '<section class="gauge"><h2>Pressure</h2><p class="gauge-line">Reading the gauge…</p></section>' +
      '<div class="bay">' +
        '<section class="hatch"><h2>Outer hatch</h2><p class="interlock" data-state="pending">Interlock checking…</p></section>' +
        '<section class="eva">' +
          '<h2>EVA prep</h2>' +
          '<p class="eva-who">' + this.name(crew) + ' · ' + suit + ' · suited up</p>' +
          '<p class="prep-status" data-state="pending">Waiting for Earth</p>' +
        '</section>' +
      '</div>';
    this.render();
  },

  render() {
    const dock = station.dock;
    const eva = station.eva;
    this.root.dataset.status = dock.hatch === 'open' && eva.state === 'approved' ? 'ok' : 'broken';

    this.root.querySelector('.gauge-line').textContent = dock.pressure
      ? 'Airlock ' + dock.pressure + ' kPa · Cabin ' + dock.cabin + ' kPa'
      : 'Reading the gauge…';

    const interlock = this.root.querySelector('.interlock');
    interlock.dataset.state = dock.hatch;
    interlock.textContent =
      dock.hatch === 'open' ? 'Equalized · hatch open' : dock.hatch === 'locked' ? 'Not equalized · hatch locked' : 'Interlock checking…';

    const prep = this.root.querySelector('.prep-status');
    prep.dataset.state = eva.state;
    prep.textContent =
      eva.state === 'approved'
        ? 'Approved'
        : eva.state === 'holding'
          ? 'Holding for cabin pressure'
          : eva.state === 'refused'
            ? 'Refused'
            : 'Waiting for Earth';
  },
};
