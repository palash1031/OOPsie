// Helm's screen, an amber HUD. mount() draws it once; render() redraws the live
// part from station.helm after every sync.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  // The angle of a pointing vector, in degrees from 0 to 360.
  angleOf(dir) {
    return ((Math.atan2(dir.y, dir.x) * 180) / Math.PI + 360) % 360;
  },

  // The attitude compass: the Sun and Earth where Earth says they are, and the arrays' needle where Helm points them.
  compass(bearings, arrays) {
    const helm = station.helm;
    const flip = station.config.nav.northUp ? -1 : 1; // SVG's y grows downward
    const at = (deg, r) => [r * Math.cos(helm.toRad(deg)), flip * r * Math.sin(helm.toRad(deg))].map((n) => n.toFixed(1));
    const [sx, sy] = at(bearings.sunAzimuth, 44);
    const [ex, ey] = at(bearings.earthAzimuth, 44);
    const needle = arrays ? '<line class="needle" x1="0" y1="0" x2="' + (40 * arrays.x).toFixed(1) + '" y2="' + (flip * 40 * arrays.y).toFixed(1) + '"/>' : '';
    return (
      '<svg class="compass" viewBox="-60 -60 120 120" aria-hidden="true">' +
        '<circle class="dial" r="52"/><line class="cross" x1="-52" y1="0" x2="52" y2="0"/><line class="cross" x1="0" y1="-52" x2="0" y2="52"/>' +
        '<circle class="sun" cx="' + sx + '" cy="' + sy + '" r="7"/>' +
        '<circle class="earth" cx="' + ex + '" cy="' + ey + '" r="5"/>' +
        needle +
        '<circle class="hub" r="4"/>' +
      '</svg>'
    );
  },

  renderHTML() {
    const helm = station.helm;
    const nav = station.config.nav;
    const pad = (n) => String(n).padStart(2, '0');
    const bearings = helm.bearings;
    const now = bearings ? bearings.asOf : null;
    const attitudeState = helm.aligned ? 'aligned' : helm.attitudeError ? 'rejected' : 'turning';
    const antennaState = helm.locked ? 'locked' : helm.antennaError ? 'off' : 'turning';
    let lit = '–';
    if (bearings && helm.arrays) {
      const sun = { x: Math.cos(helm.toRad(bearings.sunAzimuth)), y: Math.sin(helm.toRad(bearings.sunAzimuth)) };
      lit = Math.round(100 * Math.max(0, helm.arrays.x * sun.x + helm.arrays.y * sun.y)) + '%';
    }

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
        '<div class="tile"><span class="label">Sun</span><span class="value">' + (bearings ? bearings.sunAzimuth + '°' : '…') + '</span></div>' +
      '</section>' +
      '<section class="attitude-card" data-state="' + attitudeState + '">' +
        '<div class="card-top"><span class="label">Attitude</span><span class="state-badge">' +
          { turning: 'Turning…', aligned: 'Facing the Sun', rejected: 'Attitude rejected' }[attitudeState] + '</span></div>' +
        (bearings
          ? '<div class="attitude-body">' + this.compass(bearings, helm.arrays) +
              '<div class="readout">' +
                '<p class="arrays-line">Arrays at ' + (helm.arrays ? Math.round(this.angleOf(helm.arrays)) + '°' : '…') + ' · Sun at ' + bearings.sunAzimuth + '°</p>' +
                '<p class="lit-line">Array illumination: ' + lit + '</p>' +
              '</div>' +
            '</div>'
          : '<p class="arrays-line">Reading the bearings from Earth…</p>') +
      '</section>' +
      '<section class="antenna-card" data-state="' + antennaState + '">' +
        '<div class="card-top"><span class="label">High-gain antenna</span><span class="state-badge">' +
          { turning: 'Turning…', locked: 'On Earth', off: 'Off Earth' }[antennaState] + '</span></div>' +
        '<p class="antenna-line">HGA · Earth at ' + (bearings ? bearings.earthAzimuth + '°' : '…') + '</p>' +
      '</section>'
    );
  },

  render() {
    this.root.dataset.status = station.helm.aligned ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
