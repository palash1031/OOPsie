// Dockmaster's screen. mount() draws the frame once; renderForm() draws the docking
// form once Earth's port map is in; render() updates the port map and the statuses.
station.ui = {
  root: null,

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  mount(root) {
    this.root = root;
    const { plan, checklist } = station.config.dock;
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="7"/><path d="M24 9v8M24 31v8M9 24h8M31 24h8"/></svg>' +
          '<div><h1>Dockmaster</h1><p>Airlock &amp; Docking, Station Localhost</p></div>' +
        '</div>' +
        '<p class="next-arrival">Next arrival <span>' + this.escape(plan.vehicle || 'none') + '</span></p>' +
      '</header>' +
      '<section class="ports"><h2>Ports</h2><ul class="port-map"></ul></section>' +
      '<div class="bay">' +
        '<section class="request">' +
          '<h2>Docking request</h2>' +
          '<form class="dock-form"><p class="loading">Reading Earth’s port map…</p></form>' +
          '<p class="request-status" data-state="pending">Not requested yet</p>' +
        '</section>' +
        '<section class="checklist">' +
          '<h2>Arrival checklist</h2>' +
          '<ul class="steps">' + checklist.map((step) => '<li>' + this.escape(step) + '</li>').join('') + '</ul>' +
          '<p class="prep-status" data-state="pending">Not prepped yet</p>' +
        '</section>' +
      '</div>';
    root.querySelector('.dock-form').addEventListener('submit', (event) => {
      event.preventDefault();
      station.dock.submit();
    });
    this.render();
  },

  // The docking form: the vehicle, and a port from Earth's map, preset from the crew's plan.
  renderForm() {
    const { plan } = station.config.dock;
    const options = station.dock.ports
      .map(
        (port) =>
          '<option value="' + this.escape(port.id) + '"' + (port.occupant ? ' disabled' : '') + (port.id === plan.port ? ' selected' : '') + '>' +
          this.escape(port.id) + (port.occupant ? ' (' + this.escape(port.occupant) + ')' : '') +
          '</option>',
      )
      .join('');
    this.root.querySelector('.dock-form').innerHTML =
      '<label class="field"><span>Vehicle</span><input id="vehicle" value="' + this.escape(plan.vehicle) + '" readonly></label>' +
      '<details class="advanced">' +
        '<summary>Advanced</summary>' +
        '<input type="hidden" id="port" value="PORT-1">' +
        '<p>Approach on the R-bar, hold at 250 m, capture by the arm.</p>' +
      '</details>' +
      '<label class="field"><span>Port</span><select id="port">' + options + '</select></label>' +
      '<button type="submit" class="request-btn">Request docking</button>';
  },

  render() {
    const dock = station.dock;
    const clearance = dock.clearance;
    const prep = station.checklist.prep;
    const cleared = !!clearance && clearance.state === 'cleared';
    this.root.dataset.status = cleared && !!prep && prep.state === 'ready' ? 'ok' : 'broken';

    this.root.querySelector('.port-map').innerHTML = dock.ports
      .map((port) => {
        const inbound = cleared && clearance.port === port.id;
        const state = port.occupant ? 'taken' : inbound ? 'inbound' : 'free';
        const who = port.occupant ? port.occupant + ' docked' : inbound ? clearance.vehicle + ' inbound' : 'free';
        return (
          '<li data-state="' + state + '">' +
            '<b>' + this.escape(port.id) + '</b><span class="berth">' + this.escape(port.berth) + '</span><span class="who">' + this.escape(who) + '</span>' +
          '</li>'
        );
      })
      .join('');

    const status = this.root.querySelector('.request-status');
    status.dataset.state = clearance ? clearance.state : 'pending';
    status.textContent = !clearance
      ? 'Not requested yet'
      : clearance.state === 'cleared'
        ? clearance.vehicle + ' is cleared for ' + clearance.port
        : clearance.state === 'rejected'
          ? 'Rejected: ' + clearance.error
          : 'Asking Earth for ' + clearance.port + '…';

    const prepStatus = this.root.querySelector('.prep-status');
    prepStatus.dataset.state = prep ? prep.state : 'pending';
    prepStatus.textContent = !prep
      ? 'Not prepped yet'
      : prep.state === 'ready'
        ? prep.port + ' is ready for ' + prep.vehicle
        : prep.state === 'rejected'
          ? 'Rejected: ' + prep.error
          : 'Prepping ' + prep.port + '…';
    this.root.querySelector('.steps').dataset.done = String(!!prep && prep.state === 'ready');
  },
};
