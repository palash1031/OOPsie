// Atmo's screen: teal gauges around a big O2 dial, the worst-cabin alarm, and
// every cabin's CO2. mount() draws it once; render() redraws the live part from
// station.atmo after every sync.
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
    const vent = station.vent;
    const { setpoints, units, cabinNames } = station.config.atmo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const air = atmo.readings;
    const alarm = atmo.alarm;

    const o2State = !air ? '' : air.o2 < 19.5 ? 'LOW' : air.o2 > 23.5 ? 'HIGH' : 'NOMINAL';
    const temp = !air ? '--' : units === 'imperial' ? ((air.tempC * 9) / 5 + 32).toFixed(1) + ' °F' : air.tempC.toFixed(1) + ' °C';
    const level = (ppm) => (ppm > setpoints.co2MaxPpm ? 'HIGH' : 'OK');
    const earth = (status) =>
      status === 'acknowledged' || status === 'boosting' ? 'Acknowledged by Earth' : status === 'rejected' ? 'Rejected by Earth' : status ? 'Telling Earth…' : '';
    const named = (cabin) => 'Cabin ' + escape(cabin) + (cabinNames[cabin] ? ' · ' + escape(cabinNames[cabin]) : '');

    const cabins = (air ? air.cabins : []).map(
      (c) =>
        '<div class="cabin" data-cabin="' + escape(c.cabin) + '" data-ppm="' + escape(c.ppm) + '" data-level="' + level(c.ppm).toLowerCase() + '">' +
          '<span class="label">Cabin ' + escape(c.cabin) + '</span>' +
          '<span class="value">' + escape(c.ppm) + ' ppm</span>' +
          '<span class="cabin-note">' + (cabinNames[c.cabin] ? escape(cabinNames[c.cabin]) : 'Sensor OK') + '</span>' +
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
          '<div class="tile alarm" data-cabin="' + (alarm ? escape(alarm.cabin) : '') + '" data-level="' + (alarm ? level(alarm.ppm).toLowerCase() : '') + '" data-status="' + (atmo.alarmStatus || 'waiting') + '">' +
            '<div class="tile-top"><span class="label">Worst cabin</span><span class="label">Limit ' + setpoints.co2MaxPpm + ' ppm</span></div>' +
            '<span class="value alarm-line">' + (alarm ? 'Cabin ' + escape(alarm.cabin) + ', ' + escape(alarm.ppm) + ' ppm' : '--') + '</span>' +
            '<div class="alarm-foot">' +
              (alarm ? '<span class="level-chip">' + level(alarm.ppm) + '</span>' : '') +
              '<span class="ack">' + earth(atmo.alarmStatus) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="tile"><span class="label">Pressure</span><span class="value">' + (air ? air.pressureKpa.toFixed(1) + ' kPa' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Humidity</span><span class="value">' + (air ? air.humidity + '%' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Cabin temp</span><span class="value">' + temp + '</span></div>' +
          '<div class="tile"><span class="label">Breathing</span><span class="value">' + (air ? air.crew + ' crew' : '--') + '</span></div>' +
        '</div>' +
      '</section>' +
      '<section class="cabins" aria-label="CO₂ by cabin">' + cabins.join('') + '</section>' +
      '<section class="fans" data-status="' + (vent.status || 'waiting') + '">' +
        '<div class="card-top"><span class="label">Cabin fans</span><span class="ack">' + earth(vent.status) + '</span></div>' +
        '<p class="fan-line">Boosting: <strong>' + (vent.boosted === null ? '--' : named(vent.boosted)) + '</strong></p>' +
        '<p class="fan-note">Every other cabin at the normal 40%</p>' +
      '</section>'
    );
  },

  render() {
    // Green once Earth has acknowledged the alarm and the fan boost.
    this.root.dataset.status = station.atmo.settled() ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
