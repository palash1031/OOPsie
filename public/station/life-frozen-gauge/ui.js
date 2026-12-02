// Atmo's screen: teal gauges around a big O2 dial. mount() draws the frame once;
// render(state) redraws the gauges from a state; renderStatus() keeps the sensor
// feed, the Commander's acknowledgement and Earth's live view up to date.
station.ui = {
  root: null,
  /** What the gauges show right now: { o2, co2, at }. */
  shown: null,

  mount(root) {
    this.root = root;
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 17h20a5 5 0 1 0-5-5"/><path d="M8 25h29a5 5 0 1 1-5 5"/><path d="M8 33h14"/></svg>' +
          '<div><h1>Atmo</h1><p>Life Support, Station Localhost</p></div>' +
        '</div>' +
        '<p class="clock">Station time <span class="clock-time">--:--</span> UTC</p>' +
      '</header>' +
      '<div class="live"></div>' +
      '<div class="status"></div>';
    this.render(station.atmo.state);
    this.renderStatus();
  },

  // The big O2 dial: a 240° arc from 15% to 25%, with Dr. Osei's setpoint ticked on it.
  dialSVG(o2, target) {
    const point = (deg, r) => {
      const a = ((deg - 90) * Math.PI) / 180;
      return (100 + r * Math.cos(a)).toFixed(1) + ' ' + (100 + r * Math.sin(a)).toFixed(1);
    };
    const angle = (value) => -120 + 240 * Math.min(1, Math.max(0, (value - 15) / 10));
    const arc = (from, to) => 'M' + point(from, 80) + 'A80 80 0 ' + (to - from > 180 ? 1 : 0) + ' 1 ' + point(to, 80);
    const tick = angle(target);
    return (
      '<svg class="dial-svg" viewBox="0 0 200 156" aria-hidden="true">' +
        '<path class="dial-track" d="' + arc(-120, 120) + '"/>' +
        (o2 === null ? '' : '<path class="dial-fill" d="' + arc(-120, angle(o2)) + '"/>') +
        '<path class="dial-tick" d="M' + point(tick, 66) + 'L' + point(tick, 94) + '"/>' +
      '</svg>'
    );
  },

  // Redraws the gauges from a state: the O2 dial and the CO2 tile, and when that reading was taken.
  render(state) {
    const { setpoints } = station.config.atmo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    this.shown = { o2: state.o2, co2: state.co2, at: state.at };
    const o2 = typeof state.o2 === 'number' ? state.o2 : null;
    const co2 = typeof state.co2 === 'number' ? state.co2 : null;
    const o2State = o2 === null ? '' : o2 < 19.5 ? 'LOW' : o2 > 23.5 ? 'HIGH' : 'NOMINAL';
    const at = state.at ? escape(state.at) : '--:--';

    this.root.querySelector('.live').innerHTML =
      '<section class="gauges">' +
        '<div class="dial" data-at="' + (state.at ? escape(state.at) : '') + '" data-o2="' + (o2 === null ? '' : o2) + '" data-level="' + o2State.toLowerCase() + '">' +
          '<div class="dial-face">' +
            this.dialSVG(o2, setpoints.o2) +
            '<div class="dial-read">' +
              '<span class="dial-gas">O₂</span>' +
              '<span class="dial-value">' + (o2 === null ? '--' : o2.toFixed(1) + '%') + '</span>' +
              '<span class="dial-state" data-level="' + o2State.toLowerCase() + '">' + o2State + '</span>' +
            '</div>' +
          '</div>' +
          '<span class="dial-target">Setpoint ' + setpoints.o2.toFixed(1) + '%</span>' +
        '</div>' +
        '<div class="tiles">' +
          '<div class="tile co2" data-high="' + (co2 !== null && co2 > setpoints.co2Max) + '">' +
            '<div class="tile-top"><span class="label">CO₂</span><span class="label">Limit ' + setpoints.co2Max.toFixed(2) + '%</span></div>' +
            '<span class="value">' + (co2 === null ? '--' : co2.toFixed(2) + '%') + '</span>' +
          '</div>' +
          '<div class="tile updated">' +
            '<span class="label">Gauges updated</span>' +
            '<span class="value">' + at + ' UTC</span>' +
          '</div>' +
        '</div>' +
      '</section>';
  },

  // The strip under the gauges, after every poll.
  renderStatus() {
    const atmo = station.atmo;
    const feed = atmo.feed;
    const shown = this.shown || {};
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const ack =
      atmo.ack === 'accepted' ? 'Accepted by Earth'
      : atmo.ack === 'rejected' ? 'Rejected by Earth. Again in ' + station.config.atmo.pollMs / 1000 + ' s'
      : atmo.ack === 'sending' ? 'Telling Earth…'
      : 'Not sent yet';

    this.root.querySelector('.clock-time').textContent = feed.at || shown.at || '--:--';
    this.root.querySelector('.status').innerHTML =
      '<section class="feed" data-at="' + (feed.at ? escape(feed.at) : '') + '">' +
        '<span class="label">Sensor feed</span>' +
        '<span class="strip-state">' + (feed.at ? 'Reading ' + escape(feed.at) + ' in, ' + feed.count + ' this shift' : 'Waiting for the first reading') + '</span>' +
      '</section>' +
      '<section class="ack" data-ack="' + (atmo.ack || 'waiting') + '">' +
        '<div class="card-top"><span class="label">Commander’s acknowledgement</span><span class="ack-state">' + ack + '</span></div>' +
        '<p class="ack-line">O₂ as seen on the dial: <strong>' + (typeof shown.o2 === 'number' ? shown.o2.toFixed(1) + '%' : '--') + '</strong></p>' +
      '</section>' +
      '<section class="earth" data-at="' + (atmo.earthAt ? escape(atmo.earthAt) : '') + '">' +
        '<span class="label">Earth’s live view</span>' +
        '<span class="strip-state">' + (atmo.earthAt ? 'Showing the ' + escape(atmo.earthAt) + ' reading' : 'No update this shift') + '</span>' +
      '</section>';
    this.root.dataset.status = !!feed.at && shown.at === feed.at && atmo.ack === 'accepted' ? 'ok' : 'broken';
  },
};
