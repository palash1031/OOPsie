// Atmo's screen: teal gauges around a big O2 dial, the leak check and the six
// hatches. mount() draws it once; render() redraws the live part from station.atmo.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML = '<div class="live"></div>';
    this.render();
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

  renderHTML() {
    const atmo = station.atmo;
    const { setpoints, units, hatchNames } = station.config.atmo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const air = atmo.readings;
    const leak = atmo.leak;

    const o2State = !air ? '' : air.o2 < 19.5 ? 'LOW' : air.o2 > 23.5 ? 'HIGH' : 'NOMINAL';
    const temp = !air ? '--' : units === 'imperial' ? ((air.tempC * 9) / 5 + 32).toFixed(1) + ' °F' : air.tempC.toFixed(1) + ' °C';
    const logged = !leak ? '' : leak.status === 'reported' ? 'Logged with Earth' : leak.status === 'rejected' ? 'Rejected by Earth' : 'Telling Earth…';
    const report =
      atmo.pressureStatus === 'sent' ? 'Sent at ' + escape(air.at) + ' UTC'
      : atmo.pressureStatus === 'rejected' ? 'Rejected by Earth'
      : atmo.pressureStatus === 'sending' ? 'Sending…'
      : 'Not sent';
    // How many hatches the sensors report open: the ones the leak rate counts.
    const open = air ? air.hatches.filter((h) => h.open).length : null;

    const hatches = (air ? air.hatches : []).map(
      (h) =>
        '<div class="hatch" data-hatch="' + escape(h.id) + '" data-open="' + h.open + '">' +
          '<span class="label">' + escape(h.id) + '</span>' +
          '<span class="value">' + (h.open ? 'Open' : 'Sealed') + '</span>' +
          '<span class="hatch-note">' + (h.open ? escape(h.drop) + ' kPa/h' : hatchNames[h.id] ? escape(hatchNames[h.id]) : 'Hatch') + '</span>' +
        '</div>',
    );

    return (
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 17h20a5 5 0 1 0-5-5"/><path d="M8 25h29a5 5 0 1 1-5 5"/><path d="M8 33h14"/></svg>' +
          '<div><h1>Atmo</h1><p>Life Support, Station Localhost</p></div>' +
        '</div>' +
        '<p class="clock">Station time <span>' + (air ? escape(air.at) : '--:--') + ' UTC</span></p>' +
      '</header>' +
      '<section class="gauges">' +
        '<div class="dial" data-o2="' + (air ? air.o2 : '') + '">' +
          '<div class="dial-face">' +
            this.dialSVG(air ? air.o2 : null, setpoints.o2) +
            '<div class="dial-read">' +
              '<span class="dial-gas">O₂</span>' +
              '<span class="dial-value">' + (air ? air.o2.toFixed(1) + '%' : '--') + '</span>' +
              '<span class="dial-state" data-level="' + o2State.toLowerCase() + '">' + o2State + '</span>' +
            '</div>' +
          '</div>' +
          '<span class="dial-target">Setpoint ' + setpoints.o2.toFixed(1) + '%</span>' +
        '</div>' +
        '<div class="tiles">' +
          '<div class="tile leak" data-checked="' + !!leak + '" data-status="' + (leak ? leak.status : 'waiting') + '">' +
            '<div class="tile-top"><span class="label">Leak rate</span><span class="label">Open hatches ' + (open === null ? '--' : open) + '</span></div>' +
            '<span class="value leak-rate">' + (leak ? leak.rate.toFixed(2) + ' kPa/h' : '—') + '</span>' +
            '<div class="leak-foot">' +
              (leak ? '<span class="leak-chip">' + (leak.rate > 0 ? 'LEAKING' : 'AIRTIGHT') + '</span>' : '<span class="leak-chip off">NO CHECK</span>') +
              '<span class="ack">' + logged + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="tile"><span class="label">Pressure</span><span class="value">' + (air ? air.pressureKpa.toFixed(1) + ' kPa' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Humidity</span><span class="value">' + (air ? air.humidity + '%' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Cabin temp</span><span class="value">' + temp + '</span></div>' +
          '<div class="tile"><span class="label">Breathing</span><span class="value">' + (air ? air.crew + ' crew' : '--') + '</span></div>' +
        '</div>' +
      '</section>' +
      '<section class="hatches" aria-label="Hatches">' + hatches.join('') + '</section>' +
      '<section class="report" data-report="' + (atmo.pressureStatus || 'unsent') + '">' +
        '<span class="label">Hourly pressure report</span><span class="report-state">' + report + '</span>' +
      '</section>'
    );
  },

  render() {
    // Green once the leak check and the pressure report are both with Earth.
    const done = !!station.atmo.leak && station.atmo.leak.status === 'reported' && station.atmo.pressureStatus === 'sent';
    this.root.dataset.status = done ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
