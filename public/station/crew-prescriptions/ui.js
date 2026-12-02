// Sickbay's screen. mount() draws it once; render() redraws the live parts: the
// prescriptions, each with Sickbay's check of its dose, and the pharmacy restock.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.dataset.status = 'broken';
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M19 9h10v10h10v10H29v10H19V29H9V19h10z"/></svg>' +
          '<div><h1>Sickbay</h1><p>Crew &amp; Medical, Station Localhost</p></div>' +
        '</div>' +
      '</header>' +
      '<section class="rx">' +
        '<div class="section-head"><h2>Prescriptions</h2><span class="label synced" data-synced="pending"></span></div>' +
        '<ul class="rx-list"></ul>' +
      '</section>' +
      '<section class="pharmacy">' +
        '<div class="section-head"><h2>Pharmacy restock</h2><span class="label order-id"></span></div>' +
        '<ul class="order"></ul>' +
        '<p class="order-line"></p>' +
      '</section>';
    this.render();
  },

  // The prescription list: who takes what, and whether the dose checks out.
  renderRx() {
    const { crew } = station.config.med;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    return station.med
      .prescriptions()
      .map((p) => {
        const valid = station.med.validDose(p.dose);
        const who = crew[p.crew] ? crew[p.crew].name : p.crew;
        return (
          '<li class="rx-row" data-valid="' + valid + '">' +
            '<span class="drug">' + escape(p.drug + ' ' + p.dose) + '</span>' +
            '<span class="who">' + escape(who) + ' · ' + escape(p.perDay) + ' a day</span>' +
            '<span class="check">' + (valid ? '✓' : '✗ invalid dose') + '</span>' +
          '</li>'
        );
      })
      .join('');
  },

  render() {
    const { synced } = station.med;
    const { order } = station.pharmacy;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    this.root.querySelector('.rx-list').innerHTML = this.renderRx();
    const sync = this.root.querySelector('.synced');
    sync.dataset.synced = !synced ? 'pending' : synced.valid === synced.total ? 'ok' : 'short';
    sync.textContent = synced
      ? 'Flight surgeon: ' + synced.valid + ' of ' + synced.total + ' valid'
      : 'Sending to the flight surgeon…';

    const names = Object.fromEntries(station.med.prescriptions().map((p) => [p.item, p.drug]));
    this.root.querySelector('.order-id').textContent = 'Order ' + station.config.med.order;
    this.root.querySelector('.order').innerHTML = order
      ? order.items.map((line) => '<li>' + escape(names[line.item] || line.item) + '</li>').join('')
      : '';
    const line = this.root.querySelector('.order-line');
    line.dataset.order = !order ? 'pending' : order.ok ? 'ordered' : 'rejected';
    line.textContent = !order
      ? 'Sending the order to Earth…'
      : order.ok
        ? 'Ordered from Earth’s pharmacy'
        : 'Turned down by the pharmacy (' + order.status + ')';

    const checked = [...this.root.querySelectorAll('.rx-row')].every((row) => row.dataset.valid === 'true');
    this.root.dataset.status = checked && synced && synced.valid === synced.total && order && order.ok ? 'ok' : 'broken';
  },
};
