// Atmo's screen: teal gauges around a big O2 dial, and every cabin's CO2.
// mount() draws it once; render() redraws the live part from station.atmo after every sync.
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
    const { setpoints, units, retryMs, cabinNames } = station.config.atmo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const air = atmo.readings;
    const scrubber = station.scrubber;
    const telemetry = station.telemetry.status;

    const o2State = !air ? '' : air.o2 < 19.5 ? 'LOW' : air.o2 > 23.5 ? 'HIGH' : 'NOMINAL';
    // The cabins' average CO2, the number the crew watches.
    const avg = air ? atmo.average(atmo.co2Values()) : null;
    const co2State = avg === null ? '' : !Number.isFinite(avg) ? 'UNKNOWN' : avg > setpoints.co2Max ? 'HIGH' : 'OK';
    const temp = !air ? '--' : units === 'imperial' ? ((air.tempC * 9) / 5 + 32).toFixed(1) + ' °F' : air.tempC.toFixed(1) + ' °C';

    const ack = scrubber.status === 'set' ? 'Acknowledged by Earth' : scrubber.status === 'rejected' ? 'Rejected by Earth' : scrubber.status === 'setting' ? 'Telling Earth…' : '';
    const report =
      telemetry === 'sent' ? 'Sent at ' + escape(air.at) + ' UTC'
      : telemetry === 'rejected' ? 'Rejected by Earth. Retrying every ' + retryMs / 1000 + ' s'
      : telemetry === 'sending' ? 'Sending…'
      : 'Waiting for the first readings';

    const cabins = (air ? air.cabins : []).map((c) => {
      const name = cabinNames[c.cabin];
      const reading = typeof c.co2 === 'number' ? c.co2.toFixed(2) + '%' : String(c.co2);
      return (
        '<div class="cabin" data-cabin="' + escape(c.cabin) + '" data-sensor="' + escape(c.status) + '">' +
          '<span class="label">Cabin ' + escape(c.cabin) + '</span>' +
          '<span class="value">' + escape(reading) + '</span>' +
          '<span class="cabin-note">' + (c.status === 'offline' ? 'Sensor offline' : name ? escape(name) : 'Sensor OK') + '</span>' +
          (c.status === 'offline' && name ? '<span class="cabin-note">' + escape(name) + '</span>' : '') +
        '</div>'
      );
    });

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
          '<div class="tile co2" data-state="' + co2State.toLowerCase() + '">' +
            '<div class="tile-top"><span class="label">CO₂, cabin average</span><span class="label">Limit ' + setpoints.co2Max.toFixed(2) + '%</span></div>' +
            '<span class="value co2-avg">' + (avg === null ? '--' : avg.toFixed(2) + '%') + '</span>' +
            (co2State ? '<span class="co2-state">CO₂ ' + co2State + '</span>' : '') +
          '</div>' +
          '<div class="tile"><span class="label">Pressure</span><span class="value">' + (air ? air.pressureKpa.toFixed(1) + ' kPa' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Humidity</span><span class="value">' + (air ? air.humidity + '%' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Cabin temp</span><span class="value">' + temp + '</span></div>' +
          '<div class="tile"><span class="label">Breathing</span><span class="value">' + (air ? air.crew + ' crew' : '--') + '</span></div>' +
        '</div>' +
      '</section>' +
      '<section class="cabins" aria-label="CO₂ by cabin">' + cabins.join('') + '</section>' +
      '<section class="scrubbers" data-status="' + (scrubber.status || 'waiting') + '">' +
        '<div class="card-top"><span class="label">CO₂ scrubbers</span><span class="ack">' + ack + '</span></div>' +
        '<p class="scrub-line">Scrubber rate: <strong>' + (scrubber.rate === null ? '--' : scrubber.rate + '%') + '</strong></p>' +
        '<p class="scrub-note">Set from the cabin average: full duty at ' + setpoints.co2Max.toFixed(2) + '% CO₂</p>' +
      '</section>' +
      '<section class="telemetry" data-telemetry="' + (telemetry || 'waiting') + '">' +
        '<span class="label">Telemetry to Earth</span><span class="tm-state">' + report + '</span>' +
      '</section>'
    );
  },

  render() {
    // Green once Earth has the scrubber rate and the telemetry.
    this.root.dataset.status = station.atmo.settled() ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
