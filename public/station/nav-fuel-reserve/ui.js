// Helm's screen, an amber HUD. mount() draws it once; render() redraws the live
// part from station.helm after every sync.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  // A mass as the crew reads it, in their fuel units.
  mass(kg) {
    return station.config.nav.fuelUnits === 'lb' ? Math.round(kg * 2.20462) + ' lb' : this.escape(kg) + ' kg';
  },

  // The fuel card: what's on board, against the tank.
  renderFuel(fuel) {
    const nav = station.config.nav;
    if (!fuel) {
      return '<section class="fuel-card" data-state="loading"><div class="card-top"><span class="label">Fuel</span></div><p class="fuel-line">Reading the fuel books from Earth…</p></section>';
    }
    const total = station.helm.totalFuel(fuel);
    const over = total > nav.tankKg;
    const share = Math.min(100, Math.max(0, (total / nav.tankKg) * 100)) || 0;
    return (
      '<section class="fuel-card" data-state="' + (over ? 'over' : 'nominal') + '">' +
        '<div class="card-top"><span class="label">Fuel</span><span class="state-badge">' + (over ? 'Over capacity' : 'Nominal') + '</span></div>' +
        '<p class="fuel-line">On board: ' + this.mass(total) + ' / ' + this.mass(nav.tankKg) + '</p>' +
        '<div class="gauge" aria-hidden="true"><span style="width: ' + share.toFixed(1) + '%"></span></div>' +
        '<p class="fuel-parts">Reserve ' + this.mass(fuel.reserve) + ' · Last transfer +' + this.mass(fuel.transfer) + '</p>' +
      '</section>'
    );
  },

  renderHTML() {
    const helm = station.helm;
    const nav = station.config.nav;
    const pad = (n) => String(n).padStart(2, '0');
    const now = helm.stationTime;
    const burn = nav.burn;
    const planState = helm.planned[burn.id] ? 'accepted' : helm.planError ? 'rejected' : 'pending';
    const reportState = helm.reported ? 'sent' : helm.reportError ? 'rejected' : 'pending';
    const dv = nav.units === 'imperial' ? (burn.dv * 3.28084).toFixed(1) + ' ft/s' : burn.dv.toFixed(1) + ' m/s';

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
        '<div class="tile"><span class="label">Tank</span><span class="value">' + this.mass(nav.tankKg) + '</span></div>' +
      '</section>' +
      this.renderFuel(helm.fuel) +
      '<section class="plan-card" data-state="' + planState + '">' +
        '<div class="card-top"><span class="label">Burn plan</span><span class="state-badge">' +
          { pending: 'Planning…', accepted: 'Accepted', rejected: 'Rejected' }[planState] + '</span></div>' +
        '<p class="plan-line"><span class="plan-name">' + this.escape(burn.id + ' ' + burn.kind) + '</span> · Δv ' + dv + '</p>' +
        '<p class="plan-report" data-state="' + reportState + '">Daily fuel report to Mission Control: ' +
          { pending: 'sending…', sent: 'sent', rejected: 'rejected' }[reportState] + '</p>' +
      '</section>'
    );
  },

  render() {
    const live = this.root.querySelector('.live');
    live.innerHTML = this.renderHTML();
    // Green while the fuel reading makes sense.
    this.root.dataset.status = live.querySelector('.fuel-card').dataset.state === 'nominal' ? 'ok' : 'broken';
  },
};
