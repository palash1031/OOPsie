// Stowage's screen. mount() draws it once: the hold's numbers, the pick list and
// the route plan. render() fills them in as Earth answers: each pick's bin, and
// whether Earth took the route.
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
        '<div class="tile"><span class="stencil">On the manifest</span><span class="value">' + cargo.manifestItems.toLocaleString('en-US') + ' items</span></div>' +
        '<div class="tile"><span class="stencil">Unaccounted for</span><span class="value">' + cargo.unaccounted + '</span></div>' +
        '<div class="tile"><span class="stencil">Picks today</span><span class="value" data-picks></span></div>' +
      '</section>' +
      '<section class="order pick-list">' +
        '<div class="order-top"><span class="order-name"><span class="tag">Pick list</span>Today, for the crew</span><span class="order-badge"></span></div>' +
        '<ul class="picks"></ul>' +
        '<p class="order-foot">Fields as in logistics’ API docs, v' + escape(cargo.docs || '?') + '</p>' +
      '</section>' +
      '<section class="order route">' +
        '<div class="order-top"><span class="order-name"><span class="tag">Route</span>Through the hold</span><span class="order-badge"></span></div>' +
        '<p class="order-line stops"></p>' +
      '</section>';
    this.render();
  },

  render() {
    const { cargo, route } = station;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    this.root.querySelector('[data-picks]').textContent = cargo.picks.length;

    const list = this.root.querySelector('.pick-list');
    const done = cargo.found.filter(Boolean);
    list.dataset.state = !cargo.picks.length || done.length < cargo.picks.length ? 'finding' : done.every((pick) => pick.found) ? 'found' : 'missing';
    list.querySelector('.order-badge').textContent = { finding: 'Finding bins…', found: 'Every bin found', missing: 'Bins not found' }[list.dataset.state];
    list.querySelector('.picks').innerHTML = cargo.picks
      .map((pick, i) => {
        const found = cargo.found[i];
        return (
          '<li data-found="' + (found ? found.found : 'pending') + '">' +
            '<span class="pick-what">' + escape(pick.item) + ' <span class="qty">×' + escape(pick.qty) + '</span></span>' +
            '<span class="pick-bin">Bin: ' + (found ? escape(found.found ? found.bin.id : found.asked) : '…') + '</span>' +
            '<span class="pick-where">' + (found ? (found.found ? escape(found.bin.rack) : 'not found') : '') + '</span>' +
          '</li>'
        );
      })
      .join('');

    const card = this.root.querySelector('.route');
    card.dataset.state = route.state || 'queued';
    card.querySelector('.order-badge').textContent =
      route.state === 'sending' ? 'Sending…'
      : route.state === 'accepted' ? 'Accepted by Earth'
      : route.state === 'rejected' ? 'Rejected (' + route.code + ')'
      : 'Queued';
    card.querySelector('.stops').textContent =
      route.state === 'accepted' ? 'Stops: ' + route.stops.join(' → ') : 'One stop per bin, in pick-list order';

    this.root.dataset.status = list.dataset.state === 'found' ? 'ok' : 'broken';
  },
};
