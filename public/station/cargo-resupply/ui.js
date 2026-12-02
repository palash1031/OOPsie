// Stowage's screen. mount() draws it once: the hold's numbers, a card for each
// order and list going to Earth on the next ship, and the bins. render() updates
// the cards from what Earth said.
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
        '<p class="ship">Next ship ' + escape(cargo.ship.craft) + ' · ' + escape(cargo.ship.due) + '</p>' +
      '</header>' +
      '<section class="hud">' +
        '<div class="tile"><span class="stencil">On the manifest</span><span class="value">' + cargo.manifestItems.toLocaleString('en-US') + ' items</span></div>' +
        '<div class="tile"><span class="stencil">Unaccounted for</span><span class="value">' + cargo.unaccounted + '</span></div>' +
        '<div class="tile"><span class="stencil">Last order</span><span class="value">' + escape(cargo.lastOrder || 'None yet') + '</span></div>' +
      '</section>' +
      '<section class="paperwork">' +
        '<h2 class="stencil">Paperwork for ' + escape(cargo.ship.craft) + '</h2>' +
        this.cardHTML('Resupply', cargo.resupply, 'Comes up on ' + cargo.ship.craft) +
        this.cardHTML('Downmass', cargo.goingHome, 'Goes home on ' + cargo.ship.craft + ': samples, trash and broken kit') +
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

  // One order or list, as its card shows it: its lines, and where it stands with Earth.
  cardHTML(kind, data, foot) {
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    return (
      '<article class="order" data-id="' + escape(data.id) + '" data-state="queued">' +
        '<div class="order-top">' +
          '<span class="order-name"><span class="tag">' + escape(kind) + '</span>' + escape(data.id) + '</span>' +
          '<span class="order-badge">Queued</span>' +
        '</div>' +
        '<ul class="order-lines">' +
          data.lines.map((line) =>
            '<li>' + escape(line.item) + ' <span class="qty">×' + line.qty + '</span>' +
            (line.note ? ' <span class="note">(' + escape(line.note) + ')</span>' : '') + '</li>').join('') +
        '</ul>' +
        '<p class="order-foot">' + escape(foot) + '</p>' +
      '</article>'
    );
  },

  render() {
    const cargo = station.config.cargo;
    for (const [desk, data] of [[station.orders, cargo.resupply], [station.downmass, cargo.goingHome]]) {
      const card = this.root.querySelector('.order[data-id="' + data.id + '"]');
      const state = desk.state[data.id] || 'queued';
      card.dataset.state = state;
      card.querySelector('.order-badge').textContent =
        state === 'sending' ? 'Sending…'
        : state === 'accepted' ? 'Accepted by Earth'
        : state === 'rejected' ? 'Rejected (' + desk.codes[data.id] + ')'
        : 'Queued';
    }
    this.root.dataset.status = station.orders.state[cargo.resupply.id] === 'accepted' ? 'ok' : 'broken';
  },
};
