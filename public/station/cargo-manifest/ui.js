// Stowage's screen. mount() draws it once: the hold's numbers, a card for each
// manifest going to Earth on the next ship, and the bins. render() redraws the
// cards as Earth answers: each manifest's standing, and each of its items'.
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
        '<div class="tile"><span class="stencil">Items with Earth</span><span class="value" data-items-sent></span></div>' +
      '</section>' +
      '<section class="manifests">' +
        '<h2 class="stencil">Manifests for ' + escape(cargo.ship.craft) + '</h2>' +
        '<article class="order manifest" data-id="' + escape(cargo.resupply.manifest.id) + '" data-kind="Resupply"></article>' +
        '<article class="order manifest" data-id="' + escape(cargo.downmass.manifest.id) + '" data-kind="Downmass"></article>' +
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

  // A manifest's card: its standing with Earth, then each item it lists and whether Earth has it.
  manifestHTML(kind, { items, manifest }) {
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const { state, errors } = station.cargo;
    const standing = state[manifest.id];
    const label = { sending: 'Sending…', sent: 'Accepted by Earth', rejected: 'Rejected' }[standing] || 'Queued';
    const itemLabel = { sending: 'sending…', sent: 'sent ✓', rejected: 'rejected' };
    return (
      '<div class="order-top">' +
        '<span class="order-name"><span class="tag">' + escape(kind) + '</span>Manifest ' + escape(manifest.id) + ' · ' + items.length + ' items</span>' +
        '<span class="order-badge">' + label + '</span>' +
      '</div>' +
      (standing === 'rejected' ? '<p class="order-line reason">Earth: ' + escape(errors[manifest.id]) + '</p>' : '') +
      '<ul class="manifest-items">' +
        items.map((item) =>
          '<li data-state="' + (state[item.id] || 'queued') + '">' +
            '<span class="item-name">' + escape(item.item) + ' <span class="qty">×' + item.qty + '</span>' +
            (item.note ? ' <span class="note">(' + escape(item.note) + ')</span>' : '') + '</span>' +
            '<span class="item-state">' + (itemLabel[state[item.id]] || 'queued') + '</span>' +
          '</li>').join('') +
      '</ul>' +
      '<p class="order-foot">' + (kind === 'Resupply' ? 'Comes up' : 'Goes home') + ' on ' + escape(manifest.ship) + '</p>'
    );
  },

  render() {
    const cargo = station.config.cargo;
    const { state } = station.cargo;
    for (const card of this.root.querySelectorAll('.manifest')) {
      const data = card.dataset.kind === 'Resupply' ? cargo.resupply : cargo.downmass;
      card.dataset.state = state[data.manifest.id] || 'queued';
      card.innerHTML = this.manifestHTML(card.dataset.kind, data);
    }
    const items = [...cargo.resupply.items, ...cargo.downmass.items];
    this.root.querySelector('[data-items-sent]').textContent = items.filter((item) => state[item.id] === 'sent').length + ' of ' + items.length;
    this.root.dataset.status = state[cargo.resupply.manifest.id] === 'sent' ? 'ok' : 'broken';
  },
};
