// Stowage's screen. mount() draws it once: the hold's numbers, the inventory and
// the pick lists. render() fills them in from what Earth sent.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    const cargo = station.config.cargo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M7 16l17-8 17 8v17l-17 8-17-8z"/><path d="M7 16l17 8 17-8M24 24v17M15.5 12l17 8"/></svg>' +
          '<div><h1>Stowage</h1><p>Cargo, Station Localhost</p></div>' +
        '</div>' +
        '<p class="ship">Next ship ' + escape(cargo.ship.craft) + ' · ' + escape(cargo.ship.due) + '</p>' +
      '</header>' +
      '<section class="hud">' +
        '<div class="tile"><span class="stencil">Inventory</span><span class="value" data-count></span></div>' +
        '<div class="tile"><span class="stencil">Unaccounted for</span><span class="value">' + cargo.unaccounted + '</span></div>' +
        '<div class="tile"><span class="stencil">Pick lists</span><span class="value" data-picks></span></div>' +
      '</section>' +
      '<section class="order inventory">' +
        '<div class="order-top"><span class="order-name"><span class="tag">Inventory</span>' + (cargo.show === 'low' ? 'Running low' : 'Everything in the hold') + '</span><span class="order-badge"></span></div>' +
        '<ul class="bins"></ul>' +
      '</section>' +
      '<section class="order picks">' +
        '<div class="order-top"><span class="order-name"><span class="tag">Pick lists</span>For the crew</span><span class="order-badge"></span></div>' +
        '<ul class="pick-lists"></ul>' +
      '</section>';
    this.render();
  },

  render() {
    const { cargo, picks } = station;
    const config = station.config.cargo;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const standing = (desk) => (desk.state === 'loaded' ? 'Up to date' : desk.state === 'failed' ? 'Unavailable (' + desk.code + ')' : 'Loading…');

    const total = cargo.items.reduce((sum, item) => sum + item.count, 0);
    this.root.querySelector('[data-count]').textContent = total + ' items';
    const inventory = this.root.querySelector('.inventory');
    inventory.dataset.state = cargo.state;
    inventory.querySelector('.order-badge').textContent = standing(cargo);
    const shown = cargo.items
      .filter((item) => config.show === 'all' || item.count < config.lowBelow)
      .sort((a, b) => a.bin.localeCompare(b.bin));
    inventory.querySelector('.bins').innerHTML = shown.length
      ? shown.map((item) =>
          '<li class="bin" data-bin="' + escape(item.bin) + '">' +
            '<span class="bin-id">' + escape(item.bin) + '</span>' +
            '<span class="bin-what">' + escape(item.item) + '</span>' +
            '<span class="bin-left">' + escape(item.count) + ' aboard</span>' +
          '</li>').join('')
      : '<li class="empty">' + (cargo.state === 'loading' ? 'Reading the inventory from Earth…' : 'Nothing to show.') + '</li>';

    this.root.querySelector('[data-picks]').textContent = picks.state === 'loaded' ? picks.lists.length + ' open' : picks.state === 'failed' ? 'Unavailable' : '…';
    const lists = this.root.querySelector('.picks');
    lists.dataset.state = picks.state;
    lists.querySelector('.order-badge').textContent = standing(picks);
    lists.querySelector('.pick-lists').innerHTML = picks.lists
      .map((list) =>
        '<li>' +
          '<span class="pick-id">' + escape(list.id) + '</span>' +
          '<span class="pick-for">for ' + escape(config.crew[list.for] || list.for) + '</span>' +
          '<span class="pick-lines">' +
            list.lines.map((line) => escape(line.item) + ' <span class="qty">×' + escape(line.qty) + '</span> from ' + escape(line.bin)).join(', ') +
          '</span>' +
        '</li>')
      .join('');

    this.root.dataset.status = cargo.state === 'loaded' ? 'ok' : 'broken';
  },
};
