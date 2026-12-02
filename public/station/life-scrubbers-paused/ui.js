// Atmo's screen: teal gauges around a big O2 dial. mount() draws it once;
// render() redraws the live part from station.atmo after every sync.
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

  // A small line of recent CO2 readings, with the limit drawn across it.
  sparkline(values, limit) {
    const top = Math.max(limit, ...values) * 1.1;
    const bottom = Math.min(limit, ...values) * 0.9;
    const x = (i) => ((i * 120) / Math.max(1, values.length - 1)).toFixed(1);
    const y = (v) => (34 - ((v - bottom) / (top - bottom)) * 32).toFixed(1);
    return (
      '<svg class="spark" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true">' +
        '<path class="spark-limit" d="M0 ' + y(limit) + 'H120"/>' +
        '<polyline points="' + values.map((v, i) => x(i) + ',' + y(v)).join(' ') + '"/>' +
      '</svg>'
    );
  },

  renderHTML() {
    const atmo = station.atmo;
    const { setpoints, units, retryMs } = station.config.atmo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const air = atmo.readings;
    const scrub = atmo.scrubbers;
    const telemetry = station.telemetry.status;

    const o2State = !air ? '' : air.o2 < 19.5 ? 'LOW' : air.o2 > 23.5 ? 'HIGH' : 'NOMINAL';
    const history = air ? air.co2History : [];
    const co2High = !!air && air.co2 > setpoints.co2Max;
    const rising = history.length > 1 && history[history.length - 1].co2 > history[0].co2;
    const temp = !air ? '--' : units === 'imperial' ? ((air.tempC * 9) / 5 + 32).toFixed(1) + ' °F' : air.tempC.toFixed(1) + ' °C';

    const state = scrub.state === 'paused' ? 'PAUSED' + (scrub.reason ? ' (' + scrub.reason + ')' : '') : scrub.state === 'running' ? 'RUNNING' : 'checking…';
    const ack = !scrub.state ? '' : scrub.ack === 'acknowledged' ? 'Acknowledged by Earth' : scrub.ack === 'rejected' ? 'Rejected by Earth' : 'Telling Earth…';
    const beds = scrub.state === 'running' ? 'Beds A and B cycling, pulling CO₂ back under ' + setpoints.co2Max.toFixed(2) + '%' : scrub.state === 'paused' ? 'Beds A and B idle' : '';
    const report =
      telemetry === 'sent' ? 'Sent at ' + escape(air.at) + ' UTC'
      : telemetry === 'rejected' ? 'Rejected by Earth. Retrying every ' + retryMs / 1000 + ' s'
      : telemetry === 'sending' ? 'Sending…'
      : 'Waiting for the first readings';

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
          '<div class="tile co2" data-high="' + co2High + '">' +
            '<div class="tile-top"><span class="label">CO₂</span><span class="label">Limit ' + setpoints.co2Max.toFixed(2) + '%</span></div>' +
            '<span class="value">' + (air ? air.co2.toFixed(2) + '%' : '--') + '</span>' +
            (history.length
              ? '<span class="trend">' + (rising ? '↑ Up from ' : 'Steady since ') + history[0].co2.toFixed(2) + '% at ' + escape(history[0].at) + '</span>' +
                this.sparkline(history.map((h) => h.co2), setpoints.co2Max)
              : '') +
          '</div>' +
          '<div class="tile"><span class="label">Pressure</span><span class="value">' + (air ? air.pressureKpa.toFixed(1) + ' kPa' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Humidity</span><span class="value">' + (air ? air.humidity + '%' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Cabin temp</span><span class="value">' + temp + '</span></div>' +
          '<div class="tile"><span class="label">Breathing</span><span class="value">' + (air ? air.crew + ' crew' : '--') + '</span></div>' +
        '</div>' +
      '</section>' +
      '<section class="scrubbers" data-state="' + (scrub.state || 'unknown') + '" data-ack="' + scrub.ack + '">' +
        '<div class="card-top"><span class="label">CO₂ scrubbers</span><span class="ack">' + ack + '</span></div>' +
        '<p class="scrub-line">Scrubbers: <strong>' + state + '</strong></p>' +
        (beds ? '<p class="scrub-note">' + beds + '</p>' : '') +
      '</section>' +
      (scrub.state === 'paused' && scrub.reason === 'maintenance'
        ? '<p class="banner" role="alert"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l9.5 17h-19zM12 10v4.5M12 17.6v.4"/></svg>No crew work during maintenance</p>'
        : '') +
      '<section class="telemetry" data-telemetry="' + (telemetry || 'waiting') + '">' +
        '<span class="label">Telemetry to Earth</span><span class="tm-state">' + report + '</span>' +
      '</section>'
    );
  },

  render() {
    const running = station.atmo.scrubbers.state === 'running';
    this.root.dataset.status = running && station.telemetry.status !== 'rejected' ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
