// Dockmaster's screen. mount() draws the frame once; render() redraws the arrivals
// board and the hatch prep from station.dock.
station.ui = {
  root: null,

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  mount(root) {
    this.root = root;
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="7"/><path d="M24 9v8M24 31v8M9 24h8M31 24h8"/></svg>' +
          '<div><h1>Dockmaster</h1><p>Airlock &amp; Docking, Station Localhost</p></div>' +
        '</div>' +
        '<p class="next-arrival">Next arrival <span>…</span></p>' +
      '</header>' +
      '<section class="board"><h2>Arrivals</h2><ul class="arrivals"></ul></section>' +
      '<section class="prep">' +
        '<h2>Hatch prep</h2>' +
        '<p class="prep-what">Earth preps the hatch 2 h before each arrival docks.</p>' +
        '<p class="prep-status" data-state="pending">Not prepped yet</p>' +
      '</section>';
    this.render();
  },

  // An arrival's docking time, as the board shows it: "4 Dec 2026, 09:30 UTC". Station time is UTC.
  formatArrival(at) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const pad = (n) => String(n).padStart(2, '0');
    return at.getUTCDate() + ' ' + months[at.getUTCMonth()] + ' ' + at.getUTCFullYear() + ', ' + pad(at.getUTCHours()) + ':' + pad(at.getUTCMinutes()) + ' UTC';
  },

  render() {
    const dock = station.dock;
    const next = dock.arrivals[0];
    const prep = dock.prep;
    this.root.dataset.status = next && dock.confirmed[next.id] && prep && prep.state === 'ready' ? 'ok' : 'broken';
    this.root.querySelector('.next-arrival span').textContent = next ? next.vehicle : '…';

    this.root.querySelector('.arrivals').innerHTML = dock.arrivals.length
      ? dock.arrivals
          .map((arrival) => {
            const state = dock.confirmed[arrival.id] ? 'confirmed' : dock.errors[arrival.id] ? 'rejected' : 'pending';
            return (
              '<li class="arrival" data-state="' + state + '">' +
                '<p class="arrival-line">' +
                  '<b class="craft">' + this.escape(arrival.vehicle) + '</b> · ' +
                  '<span class="when">' + this.escape(this.formatArrival(dock.parseArrival(arrival.date))) + '</span> · ' +
                  '<span class="port">' + this.escape(arrival.port) + '</span>' +
                '</p>' +
                '<span class="confirm">' + (state === 'confirmed' ? 'Confirmed' : state === 'rejected' ? 'Not confirmed' : 'Confirming…') + '</span>' +
                '<p class="cargo">From ' + this.escape(arrival.from) + ' · ' + this.escape(arrival.cargo) + '</p>' +
              '</li>'
            );
          })
          .join('')
      : '<li class="empty">Reading Earth’s arrivals board…</li>';

    const status = this.root.querySelector('.prep-status');
    status.dataset.state = prep ? prep.state : 'pending';
    status.textContent = !prep
      ? 'Not prepped yet'
      : prep.state === 'ready'
        ? prep.port + ' hatch is prepped'
        : prep.state === 'rejected'
          ? 'Rejected: ' + prep.error
          : 'Asking Earth to prep ' + prep.port + '…';
  },
};
