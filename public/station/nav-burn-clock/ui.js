// Helm's screen, an amber HUD. mount() draws it once; render() redraws the live
// part from station.helm after every sync.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  // A burn's time and countdown, as the card shows them. Station time is UTC.
  formatBurn(burn, now) {
    const at = burn.at;
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const when = at.getUTCDate() + ' ' + months[at.getUTCMonth()] + ' ' + at.getUTCFullYear() + ' ' + pad(at.getUTCHours()) + ':' + pad(at.getUTCMinutes()) + ' UTC';
    const ms = at.getTime() - now.getTime();
    const minutes = Math.floor(Math.abs(ms) / 60000);
    const years = Math.floor(minutes / 525960);
    const span =
      years >= 1 ? years + (years === 1 ? ' year' : ' years')
      : minutes >= 60 ? Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min'
      : minutes + ' min';
    return { at, when, countdown: ms < 0 ? 'overdue by ' + span : 'in ' + span };
  },

  renderHTML() {
    const helm = station.helm;
    const nav = station.config.nav;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const pad = (n) => String(n).padStart(2, '0');
    const burn = helm.next();
    const now = helm.stationTime;
    const shown = burn && now ? this.formatBurn(burn, now) : null;
    const armed = !!burn && !!helm.armed[burn.id];
    const shared = !!burn && !!station.calendar.shared[burn.id];
    const arm = armed ? 'armed' : helm.lastError ? 'rejected' : 'pending';
    const dv = burn ? (nav.units === 'imperial' ? (burn.dv * 3.28084).toFixed(1) + ' ft/s' : burn.dv.toFixed(1) + ' m/s') : '';

    // The next 24 hours of station time, with the burn on it (pinned to an edge when it's off the strip).
    let strip = '<span class="strip-empty">No burns planned</span>';
    if (shown) {
      const share = (shown.at.getTime() - now.getTime()) / 86400000;
      const left = Math.min(100, Math.max(0, share * 100)).toFixed(1);
      const label = share < 0 ? '◀ ' + escape(burn.id) : share > 1 ? escape(burn.id) + ' ▶' : escape(burn.id);
      strip = '<span class="strip-burn' + (share < 0 || share > 1 ? ' off' : '') + '" style="left: ' + left + '%">' + label + '</span>';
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
        '<div class="tile"><span class="label">Fuel</span><span class="value">' + nav.fuel.kg + ' of ' + nav.fuel.tankKg + ' kg</span></div>' +
        '<div class="tile"><span class="label">Burns planned</span><span class="value">' + helm.burns.length + '</span></div>' +
      '</section>' +
      '<section class="burn-card" data-arm="' + arm + '">' +
        '<div class="burn-top"><span class="label">Next burn</span>' +
          '<span class="arm-badge">' + (arm === 'armed' ? 'Armed' : arm === 'rejected' ? 'Arm rejected' : 'Arming…') + '</span></div>' +
        (shown
          ? '<p class="burn-line"><span class="burn-name">' + escape(burn.id + ' ' + burn.kind) + '</span> · <span class="burn-when">' + escape(shown.when) + '</span></p>' +
            '<p class="burn-countdown">' + escape(shown.countdown) + '</p>' +
            '<dl class="burn-facts">' +
              '<div><dt>Δv</dt><dd>' + dv + '</dd></div>' +
              '<div><dt>Window</dt><dd class="window" data-window="' + (shared ? 'shared' : 'missing') + '">' + nav.windowMinutes + ' min · ' +
                (shared ? 'on Mission Control’s calendar' : 'not on Mission Control’s calendar') + '</dd></div>' +
            '</dl>'
          : '<p class="burn-line">Reading the burn plan from Earth…</p>') +
      '</section>' +
      '<section class="strip" aria-label="The next 24 hours">' +
        '<div class="strip-head"><span class="label">Next 24 h</span><span class="label">now → +24 h</span></div>' +
        '<div class="strip-track"><span class="strip-now"></span>' + strip + '</div>' +
      '</section>' +
      '<section class="checklist"><h2>Before the burn</h2><ul>' +
        nav.checklist.map((item) => '<li>' + escape(item) + '</li>').join('') +
      '</ul></section>'
    );
  },

  render() {
    const burn = station.helm.next();
    this.root.dataset.status = burn && station.helm.armed[burn.id] ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
