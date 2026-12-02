// Helm's screen, an amber HUD. mount() draws it once; render() redraws the live
// part from station.helm after every manoeuvre.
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

  // One row per pulse of a manoeuvre: the thruster that fired, and what Earth said.
  pulseRows(planned, answers) {
    return planned
      .map((pulse, n) => {
        const answer = answers && answers[n];
        const state = !answer ? 'queued' : answer.fired ? 'fired' : 'rejected';
        const thruster = answer ? answer.sent.thruster || '—' : pulse.thruster;
        return '<li data-state="' + state + '">Pulse ' + (n + 1) + ' · ' + this.escape(thruster) + ' · ' + state + '</li>';
      })
      .join('');
  },

  renderHTML() {
    const helm = station.helm;
    const nav = station.config.nav;
    const debris = nav.debris;
    const dodgeState = helm.dodged ? 'dodged' : helm.dodgeAnswers ? 'failed' : 'firing';
    const holdState = helm.holding ? 'holding' : helm.holdAnswers ? 'failed' : 'waiting';

    return (
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(-24 24 24)"/><circle cx="24" cy="24" r="6"/><circle class="dot" cx="40" cy="17" r="2.6"/></svg>' +
          '<div><h1>Helm</h1><p>Propulsion &amp; Nav, Station Localhost</p></div>' +
        '</div>' +
        '<p class="clock">Debris pass in <span>' + this.escape(debris.pass || '--') + '</span></p>' +
      '</header>' +
      '<section class="hud">' +
        '<div class="tile"><span class="label">Orbit</span><span class="value">' + nav.orbit.periapsisKm + ' × ' + nav.orbit.apoapsisKm + ' km</span></div>' +
        '<div class="tile"><span class="label">Speed</span><span class="value">' + nav.speedKmS.toFixed(2) + ' km/s</span></div>' +
        '<div class="tile"><span class="label">Debris</span><span class="value">' + this.escape(debris.object || 'none') + '</span></div>' +
      '</section>' +
      '<section class="dodge-card" data-state="' + dodgeState + '">' +
        '<div class="card-top"><span class="label">Debris dodge</span><span class="state-badge">' +
          { firing: 'Firing…', dodged: 'Dodged', failed: 'Dodge failed' }[dodgeState] + '</span></div>' +
        '<ul class="pulses">' + this.pulseRows(nav.dodge, helm.dodgeAnswers) + '</ul>' +
        '<p class="plan-note">Planned: ' + nav.dodge.map((pulse) => this.escape(pulse.thruster)).join(', ') + ', 300 ms apart</p>' +
      '</section>' +
      '<section class="hold-card" data-state="' + holdState + '">' +
        '<div class="card-top"><span class="label">Attitude hold</span><span class="state-badge">' +
          { waiting: 'Waiting for the dodge', holding: 'Holding', failed: 'Failed' }[holdState] + '</span></div>' +
        '<ul class="pulses">' + this.pulseRows(nav.hold, helm.holdAnswers) + '</ul>' +
      '</section>'
    );
  },

  render() {
    this.root.dataset.status = station.helm.dodged ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
