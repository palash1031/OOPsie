// Stowage's screen. mount() draws it once: the hold's numbers, the orders from
// Earth, and the bins. render() redraws the orders as Earth answers: a card for
// each watched order, then every open order by its id.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    const cargo = station.config.cargo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const bins = [...cargo.bins].sort((a, b) => (cargo.sort === 'name' ? a.holds.localeCompare(b.holds) : a.id.localeCompare(b.id)));
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M7 16l17-8 17 8v17l-17 8-17-8z"/><path d="M7 16l17 8 17-8M24 24v17M15.5 12l17 8"/></svg>' +
          '<div><h1>Stowage</h1><p>Cargo, Station Localhost</p></div>' +
        '</div>' +
        '<p class="ship">Next ship ' + escape(cargo.ship.craft) + ' · <span class="when">' + escape(cargo.ship.due) + '</span></p>' +
      '</header>' +
      '<section class="hud">' +
        '<div class="tile"><span class="stencil">On the manifest</span><span class="value">' + cargo.manifestItems.toLocaleString('en-US') + ' items</span></div>' +
        '<div class="tile"><span class="stencil">Unaccounted for</span><span class="value">' + cargo.unaccounted + '</span></div>' +
        '<div class="tile"><span class="stencil">Open orders</span><span class="value" data-open>…</span></div>' +
      '</section>' +
      '<section class="orders">' +
        '<h2 class="stencil">Orders from Earth</h2>' +
        '<div class="watched"></div>' +
        '<ul class="order-list"></ul>' +
      '</section>' +
      '<section class="hold">' +
        '<h2 class="stencil">Hold</h2>' +
        '<ul class="bins">' +
          bins.map((bin) =>
            '<li class="bin" data-bin="' + escape(bin.id) + '">' +
              '<span class="bin-id">' + escape(bin.id) + '</span>' +
              '<span class="bin-what">' + escape(bin.holds) + '</span>' +
              '<span class="bin-left">' + escape(bin.left) + '</span>' +
            '</li>').join('') +
        '</ul>' +
      '</section>';
    this.render();
  },

  // A watched order's card: where Earth says it is, and whether its delivery is confirmed.
  watchHTML(entry) {
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const { order, tracking, confirmation } = entry;
    const names = station.config.cargo.crew;
    const state = !tracking ? 'asking' : tracking.found ? 'found' : 'missing';
    const confirm = !confirmation ? 'pending' : confirmation.ok ? 'confirmed' : 'failed';
    const where =
      state === 'found' ? escape(tracking.status) + ' by ' + escape(tracking.ship) + ', <span class="when">' + escape(tracking.on) + '</span> · bin ' + escape(tracking.bin)
      : state === 'missing' ? 'Earth: not found (' + tracking.status + ')'
      : 'asking Earth…';
    return (
      '<article class="order watch" data-tracking="' + state + '" data-confirm="' + confirm + '">' +
        '<div class="order-top">' +
          '<span class="order-name"><span class="tag">Watched</span>' + escape(order.item) + ' <span class="qty">×' + order.qty + '</span></span>' +
          '<span class="order-badge">' + (state === 'found' ? escape(tracking.status) : state === 'missing' ? 'Not found' : 'Tracking…') + '</span>' +
        '</div>' +
        '<p class="order-line">Tracking order ' + escape(tracking ? tracking.id : station.cargo.trackingId(order)) + ' · ' + where + '</p>' +
        '<p class="order-line confirm">Delivery confirmation · ' +
          (confirm === 'confirmed' ? 'Confirmed, order closed' : confirm === 'failed' ? 'Failed (' + confirmation.status + ')' : 'Sending…') + '</p>' +
        '<p class="order-foot">For ' + escape(names[order.for] || order.for) + '</p>' +
      '</article>'
    );
  },

  render() {
    const cargo = station.cargo;
    const names = station.config.cargo.crew;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const watched = cargo.watched.map((entry) => entry.order);
    this.root.querySelector('[data-open]').textContent = cargo.orders.length;
    this.root.querySelector('.watched').innerHTML = cargo.watched.length
      ? cargo.watched.map((entry) => this.watchHTML(entry)).join('')
      : '<p class="order-empty">Reading Earth’s open orders…</p>';
    this.root.querySelector('.order-list').innerHTML = cargo.orders
      .map((order) =>
        '<li data-watched="' + watched.includes(order) + '">' +
          '<span class="order-id">' + escape(cargo.trackingId(order)) + '</span>' +
          '<span class="order-what">' + escape(order.item) + ' <span class="qty">×' + order.qty + '</span></span>' +
          '<span class="order-for">for ' + escape(names[order.for] || order.for) + '</span>' +
        '</li>')
      .join('');
    const first = cargo.watched[0];
    this.root.dataset.status = first && first.tracking && first.tracking.found ? 'ok' : 'broken';
  },
};
