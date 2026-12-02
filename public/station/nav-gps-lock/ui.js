// Helm's screen, an amber HUD. mount() draws it once; render() redraws the live
// part from station.helm after every sync.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  // The sensor strip: each sensor the crew shows, as Helm reads it from Earth's status word.
  sensorLine(status) {
    const helm = station.helm;
    const parts = [];
    for (const name of station.config.nav.show) {
      if (name === 'gps') parts.push('GPS: ' + (helm.hasFlag(status, helm.GPS) ? 'lock' : 'no lock'));
      if (name === 'stars') parts.push('Star tracker: ' + (helm.hasFlag(status, helm.STARS) ? 'fix' : 'no fix'));
    }
    return parts.join(' · ');
  },

  renderHTML() {
    const helm = station.helm;
    const nav = station.config.nav;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const pad = (n) => String(n).padStart(2, '0');
    const now = helm.stationTime;
    const known = helm.status !== null;
    const plotState = helm.plotted ? 'plotted' : helm.plotError ? 'refused' : 'pending';
    const healthState = helm.reported ? 'sent' : helm.healthError ? 'rejected' : 'pending';

    return (
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(-24 24 24)"/><circle cx="24" cy="24" r="6"/><circle class="dot" cx="40" cy="17" r="2.6"/></svg>' +
          '<div><h1>Helm</h1><p>Propulsion &amp; Nav, Station Localhost</p></div>' +
        '</div>' +
        '<p class="clock">Station time <span>' + (now ? pad(now.getUTCHours()) + ':' + pad(now.getUTCMinutes()) : '--:--') + ' UTC</span></p>' +
      '</header>' +
      '<section class="hud">' +
        '<div class="tile"><span class="label">Orbit</span><span class="value">' + nav.orbit.periapsisKm + ' × ' + nav.orbit.apoapsisKm + ' km</span></div>' +
        '<div class="tile"><span class="label">Speed</span><span class="value">' + nav.speedKmS.toFixed(2) + ' km/s</span></div>' +
        '<div class="tile"><span class="label">Sensor status</span><span class="value">' + (known ? escape(helm.status) : '…') + '</span></div>' +
      '</section>' +
      '<section class="sensors" aria-label="Nav sensors">' +
        '<span class="label">Sensors</span>' +
        '<p class="sensor-line">' + (known ? escape(this.sensorLine(helm.status)) : 'Reading the sensors…') + '</p>' +
      '</section>' +
      '<section class="plotter-card" data-state="' + plotState + '">' +
        '<div class="card-top"><span class="label">Course plotter</span><span class="state-badge">' +
          { pending: 'Waiting…', plotted: 'Plotted', refused: 'Refused' }[plotState] + '</span></div>' +
        '<p class="plot-line"><span class="plot-name">' + escape(nav.leg.id) + '</span> · to ' + escape(nav.leg.to) + '</p>' +
        '<p class="plot-note">' +
          { pending: 'Reading the sensors…', plotted: 'Plotted with Earth.', refused: 'Refusing to plot without GPS' }[plotState] + '</p>' +
      '</section>' +
      '<section class="health-card" data-state="' + healthState + '">' +
        '<div class="card-top"><span class="label">Nav health report</span><span class="state-badge">' +
          { pending: 'Sending…', sent: 'Sent', rejected: 'Rejected' }[healthState] + '</span></div>' +
        '<p class="health-line">NAV-HEALTH to Mission Control, for status ' + (known ? escape(helm.status) : '…') + '</p>' +
      '</section>'
    );
  },

  render() {
    this.root.dataset.status = station.helm.plotted ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
