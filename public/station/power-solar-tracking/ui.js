// Gridline's screen, yellow-green on slate. mount() draws it once; render() redraws
// the live part from station.power after every turn of the arrays.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.dataset.view = station.config.power.view;
    root.innerHTML = '<div class="live"></div>';
    // Toll's button: turn the arrays to the Sun right now.
    root.addEventListener('click', (event) => {
      if (event.target.closest('.track-btn')) station.power.track('button');
    });
    this.render();
  },

  renderHTML() {
    const power = station.power;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const kw = (value) => value.toFixed(1) + ' kW';

    const head =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 6 13 27h10l-3 15 15-22H25z"/></svg>' +
          '<div><h1>Gridline</h1><p>Power, Station Localhost</p></div>' +
        '</div>' +
        '<p class="sky" data-sky="' + (power.sun ? 'sun' : 'unknown') + '">' + (power.sun ? 'Sunlit · charging' : 'Grid state unknown') + '</p>' +
      '</header>';
    if (!power.sun) return head + '<p class="waiting">Reading the grid from Earth…</p>';

    const battery = Math.max(0, Math.min(100, power.battery));
    const peak = power.arrays.reduce((sum, array) => sum + array.peakKw, 0);
    const rows = power.arrays.map((array) =>
      '<li class="array" data-array="' + escape(array.id) + '" data-tracked="' + (array.trackedAt ? 'yes' : 'never') + '">' +
        '<svg class="wing" viewBox="0 0 40 40" aria-hidden="true" style="transform: rotate(' + Math.round(array.angle - power.sun.angle) + 'deg)">' +
          '<rect x="6" y="16" width="28" height="8" rx="2"/><path d="M20 24v10"/></svg>' +
        '<span class="array-name">Array ' + escape(array.id) + '</span>' +
        '<span class="array-kw">' + kw(power.output(array)) + '</span>' +
        '<span class="array-meta">' +
          '<span class="array-angle">pointing ' + Math.round(array.angle) + '°</span>' +
          '<span class="array-tracked">Last tracked: ' + (array.trackedAt ? escape(array.trackedAt) + ' UTC' : 'never') + '</span>' +
        '</span>' +
      '</li>').join('');

    return (
      head +
      '<section class="tiles">' +
        '<div class="tile">' +
          '<span class="label">Battery</span><span class="value">' + battery + '%</span>' +
          '<span class="bar"><span class="bar-fill" style="width: ' + battery + '%"></span></span>' +
        '</div>' +
        '<div class="tile">' +
          '<span class="label">Solar</span><span class="value">' + kw(power.solarKw()) + '</span>' +
          '<span class="sub">of ' + kw(peak) + ' facing the Sun</span>' +
        '</div>' +
        '<div class="tile" data-plan="' + (power.plan ? 'confirmed' : 'none') + '">' +
          '<span class="label">Charge plan</span><span class="value">' + (power.plan ? escape(power.plan.fullBy) + ' UTC' : '--:--') + '</span>' +
          '<span class="sub">' + (power.plan ? 'Battery full by then' : 'No plan yet') + '</span>' +
        '</div>' +
      '</section>' +
      '<section class="arrays-panel">' +
        '<div class="panel-head"><h2>Solar arrays</h2><span class="label">Sun at ' + power.sun.angle + '°</span></div>' +
        '<ul class="arrays">' + rows + '</ul>' +
        '<div class="panel-foot">' +
          '<button type="button" class="track-btn">Track now</button>' +
          '<span class="label">Auto-track every ' + station.config.power.trackEveryMs / 1000 + ' s</span>' +
        '</div>' +
      '</section>'
    );
  },

  render() {
    const power = station.power;
    const tracked = power.arrays.length > 0 && power.arrays.every((array) => array.trackedAt);
    this.root.dataset.status = tracked && power.plan ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
