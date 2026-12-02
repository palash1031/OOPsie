// Helm's screen, an amber HUD. mount() draws it once; render() redraws the live
// part from station.helm whenever the target or the plan changes.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  renderHTML() {
    const helm = station.helm;
    const nav = station.config.nav;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const pad = (n) => String(n).padStart(2, '0');
    const clock = (date) => pad(date.getUTCHours()) + ':' + pad(date.getUTCMinutes());
    const dv = (value) => (nav.units === 'imperial' ? (value * 3.28084).toFixed(1) + ' ft/s' : value.toFixed(1) + ' m/s');
    const now = helm.stationTime;
    const plan = helm.plan;
    const warning = nav.warning;
    const planState = !plan ? 'plotting' : helm.armed[plan.planId] ? 'armed' : helm.armError ? 'rejected' : 'arming';
    const planBadge = { plotting: 'Plotting…', arming: 'Arming…', armed: 'Plan armed', rejected: 'Plan rejected' };
    const reportState = helm.reported ? 'sent' : helm.reportError ? 'rejected' : 'pending';

    return (
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(-24 24 24)"/><circle cx="24" cy="24" r="6"/><circle class="dot" cx="40" cy="17" r="2.6"/></svg>' +
          '<div><h1>Helm</h1><p>Propulsion &amp; Nav, Station Localhost</p></div>' +
        '</div>' +
        '<p class="clock">Station time <span>' + (now ? clock(now) : '--:--') + ' UTC</span></p>' +
      '</header>' +
      '<section class="hud">' +
        '<div class="tile"><span class="label">Orbit</span><span class="value">' + nav.orbit.periapsisKm + ' × ' + nav.orbit.apoapsisKm + ' km</span></div>' +
        '<div class="tile"><span class="label">Speed</span><span class="value">' + nav.speedKmS.toFixed(2) + ' km/s</span></div>' +
        '<div class="tile"><span class="label">Debris watch</span><span class="value">' + (nav.debrisWatch ? 'On' : 'Off') + '</span></div>' +
      '</section>' +
      '<section class="target-card" data-target="' + escape(helm.target || '') + '">' +
        '<span class="label">Target</span>' +
        '<p class="target-line">' + (helm.target ? escape(helm.target) + ' <span class="why">(' + escape(nav.targets[helm.target] || 'manual') + ')</span>' : 'No target') + '</p>' +
      '</section>' +
      '<section class="plan-card" data-state="' + planState + '" data-for="' + (plan ? escape(plan.targetId) : '') + '">' +
        '<div class="card-top"><span class="label">Course plan</span><span class="state-badge">' + planBadge[planState] + '</span></div>' +
        (plan
          ? '<p class="plan-line"><span class="plan-name">' + escape(plan.planId) + '</span> · to ' + escape(plan.targetId) + ' · ' + plan.burns.length + ' burns</p>' +
            '<ul class="burns">' + plan.burns.map((burn) => '<li>' + clock(new Date(burn.at)) + ' UTC · ' + dv(burn.dv) + '</li>').join('') + '</ul>'
          : '<p class="plan-line">Asking Earth for a course…</p>') +
      '</section>' +
      '<section class="debris-card" data-report="' + reportState + '">' +
        '<div class="card-top"><span class="label">Debris warning</span><span class="report">' +
          { pending: 'Reporting…', sent: 'Reported to Mission Control', rejected: 'Report rejected' }[reportState] + '</span></div>' +
        '<p class="debris-line">' + escape(warning.id) + ' · ' + escape(warning.object) + ' · closest approach ' + clock(new Date(warning.closest)) + ' UTC</p>' +
      '</section>'
    );
  },

  render() {
    const plan = station.helm.plan;
    this.root.dataset.status = plan && station.helm.armed[plan.planId] && plan.targetId === station.helm.target ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
