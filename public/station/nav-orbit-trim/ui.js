// Helm's screen, an amber HUD. mount() draws it once; render() redraws the live
// part from station.helm after every sync.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  // Where a firing stands: fired once Earth clears it, aborted if Earth said no.
  stateOf(id) {
    const helm = station.helm;
    return helm.cleared[id] ? 'fired' : helm.aborted[id] ? 'aborted' : 'pending';
  },

  renderHTML() {
    const helm = station.helm;
    const nav = station.config.nav;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const pad = (n) => String(n).padStart(2, '0');
    const now = helm.orbit ? helm.orbit.at : null;
    const trim = nav.trim;
    const trimSent = helm.sent[trim.id];
    const trimState = this.stateOf(trim.id);
    const nudge = nav.keeping;
    const nudgeSent = helm.sent[nudge.id];
    const nudgeState = this.stateOf(nudge.id);
    const power = (firing) => (firing ? firing.power + '%' : '…');
    const bar = (firing) => Math.min(100, Math.max(0, firing ? firing.power : 0));
    const dv =
      typeof trim.deltaV !== 'number' ? '–'
      : nav.units === 'imperial' ? (trim.deltaV * 3.28084).toFixed(2) + ' ft/s'
      : trim.deltaV.toFixed(2) + ' m/s';
    const trimBadge = { pending: 'Requesting clearance…', fired: 'Fired', aborted: 'Trim aborted by Earth' };
    const nudgeBadge = { pending: 'Requesting clearance…', fired: 'Nudged', aborted: 'Nudge aborted by Earth' };

    return (
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(-24 24 24)"/><circle cx="24" cy="24" r="6"/><circle class="dot" cx="40" cy="17" r="2.6"/></svg>' +
          '<div><h1>Helm</h1><p>Propulsion &amp; Nav, Station Localhost</p></div>' +
        '</div>' +
        '<p class="clock">Station time <span>' + (now ? pad(now.getUTCHours()) + ':' + pad(now.getUTCMinutes()) : '--:--') + ' UTC</span></p>' +
      '</header>' +
      '<section class="hud">' +
        '<div class="tile"><span class="label">Orbit</span><span class="value">' +
          (helm.orbit ? helm.orbit.periapsisKm.toFixed(0) + ' × ' + helm.orbit.apoapsisKm.toFixed(0) + ' km' : '…') + '</span></div>' +
        '<div class="tile"><span class="label">Speed</span><span class="value">' + nav.speedKmS.toFixed(2) + ' km/s</span></div>' +
        '<div class="tile"><span class="label">Fuel</span><span class="value">' + nav.fuel.kg + ' of ' + nav.fuel.tankKg + ' kg</span></div>' +
      '</section>' +
      '<section class="trim-card" data-state="' + trimState + '" data-power="' + (trimSent ? escape(trimSent.power) : '') + '">' +
        '<div class="card-top"><span class="label">Orbit trim</span><span class="state-badge">' + trimBadge[trimState] + '</span></div>' +
        '<p class="trim-line"><span class="trim-name">' + escape(trim.id) + ' prograde</span> · Δv ' + dv + '</p>' +
        '<p class="trim-mode">Mode: ' + escape(trim.mode) + ' · Power ' + escape(power(trimSent)) + '</p>' +
        '<div class="power-bar" aria-hidden="true"><span style="width: ' + bar(trimSent) + '%"></span></div>' +
      '</section>' +
      '<section class="keeping-card" data-state="' + nudgeState + '">' +
        '<div class="card-top"><span class="label">Station-keeping</span><span class="state-badge">' + nudgeBadge[nudgeState] + '</span></div>' +
        '<p class="keeping-line"><span class="trim-name">' + escape(nudge.id) + '</span> · fine · Power ' + escape(power(nudgeSent)) +
          ' · once an orbit, every ' + nudge.everyMin + ' min</p>' +
      '</section>'
    );
  },

  render() {
    this.root.dataset.status = station.helm.cleared[station.config.nav.trim.id] ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
