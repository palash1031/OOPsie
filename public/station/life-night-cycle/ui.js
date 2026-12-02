// Atmo's screen: teal gauges around a big O2 dial, the night cycle and quiet
// hours. mount() draws it once; render() redraws the live part from station.atmo.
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

  // The scrubber bypass valve, with hiss lines while it's open at all.
  valveSVG(open) {
    return (
      '<svg class="valve" data-hiss="' + open + '" viewBox="0 0 48 48" aria-hidden="true">' +
        '<path d="M6 30h12M30 30h12M18 24h12v12H18z"/><path d="M24 24v-8M17 16h14"/>' +
        (open ? '<path class="hiss" d="M33 12c2-2 4 0 6-2M35 18c2-2 4 0 6-2M33 6c2-2 4 0 6-2"/>' : '') +
      '</svg>'
    );
  },

  renderHTML() {
    const atmo = station.atmo;
    const { setpoints, units, quietHours } = station.config.atmo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const air = atmo.readings;
    const applied = atmo.applied;
    const quiet = atmo.quiet;
    const earth = (status) => (status === 'set' || status === 'sent' ? 'Taken by Earth' : status === 'rejected' ? 'Rejected by Earth' : status ? 'Telling Earth…' : '');

    const o2State = !air ? '' : air.o2 < 19.5 ? 'LOW' : air.o2 > 23.5 ? 'HIGH' : 'NOMINAL';
    const temp = !air ? '--' : units === 'imperial' ? ((air.tempC * 9) / 5 + 32).toFixed(1) + ' °F' : air.tempC.toFixed(1) + ' °C';
    const bypass = applied ? Math.round(applied.bypass) : null;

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
          '<div class="tile cycle" data-profile="' + (applied ? escape(applied.profile) : '') + '" data-bypass-shown="' + (bypass === null ? '' : bypass) + '" data-status="' + (applied ? applied.status : 'waiting') + '">' +
            '<div class="tile-top"><span class="label">' + (applied ? escape(applied.profile) + ' cycle' : 'Cycle') + '</span><span class="ack">' + earth(applied && applied.status) + '</span></div>' +
            '<div class="cycle-row">' +
              this.valveSVG(!!applied && applied.bypass > 0) +
              '<div class="cycle-text">' +
                '<span class="cycle-profile">Profile: ' + (applied ? escape(applied.profile) : '--') + '</span>' +
                '<span class="value cycle-line">' + (applied ? 'Bypass ' + bypass + '% · Fans ' + Math.round(applied.fans) + '%' : '--') + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="tile"><span class="label">CO₂</span><span class="value">' + (air ? air.co2.toFixed(2) + '%' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Humidity</span><span class="value">' + (air ? air.humidity + '%' : '--') + '</span></div>' +
          '<div class="tile"><span class="label">Cabin temp</span><span class="value">' + temp + '</span></div>' +
          '<div class="tile"><span class="label">Breathing</span><span class="value">' + (air ? air.crew + ' crew' : '--') + '</span></div>' +
        '</div>' +
      '</section>' +
      '<section class="quiet" data-noisy="' + (!!quiet && quiet.bypassOpen) + '" data-status="' + (quiet ? quiet.status : 'waiting') + '">' +
        '<div class="card-top"><span class="label">Quiet hours, ' + escape(quietHours) + '</span><span class="ack">' + earth(quiet && quiet.status) + '</span></div>' +
        '<p class="quiet-line">' + (!quiet ? '--' : quiet.bypassOpen ? 'Noisy: the bypass hisses all night' : 'Quiet: bypass shut, fans at ' + Math.round(quiet.fans) + '%') + '</p>' +
      '</section>'
    );
  },

  render() {
    // Green once Earth has taken the valve setting and the noise report.
    this.root.dataset.status = station.atmo.settled() ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
