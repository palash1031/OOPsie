// Stowage's screen. mount() draws it once: the hold's numbers, the scan log and
// the restock card. render() redraws the live parts as Earth answers: what each
// scanned bin holds, and whether Earth took the restock.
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
        '<p class="ship">Scanner ' + escape(cargo.scanner.model) + ' · codes start ' + escape(cargo.scanner.prefix || '(nothing)') + '</p>' +
      '</header>' +
      '<section class="hud">' +
        '<div class="tile"><span class="stencil">On the manifest</span><span class="value">' + cargo.manifestItems.toLocaleString('en-US') + ' items</span></div>' +
        '<div class="tile"><span class="stencil">Unaccounted for</span><span class="value">' + cargo.unaccounted + '</span></div>' +
        '<div class="tile"><span class="stencil">Scans today</span><span class="value" data-scans></span></div>' +
      '</section>' +
      '<section class="order scans">' +
        '<div class="order-top"><span class="order-name"><span class="tag">Scan log</span>Bins scanned today</span></div>' +
        '<ol class="scan-log"></ol>' +
      '</section>' +
      '<section class="order restock">' +
        '<div class="order-top">' +
          '<span class="order-name"><span class="tag">Restock</span>' + escape(cargo.restocked.item) + ' <span class="qty">×' + cargo.restocked.qty + '</span></span>' +
          '<span class="order-badge"></span>' +
        '</div>' +
        '<p class="order-foot">Into the bin scanned as ' + escape(cargo.restocked.code) + '</p>' +
      '</section>';
    this.render();
  },

  render() {
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const { scans } = station.cargo;
    this.root.querySelector('[data-scans]').textContent = scans.length;
    this.root.querySelector('.scan-log').innerHTML = scans
      .map((scan) =>
        '<li data-found="' + (scan.found === null ? 'pending' : scan.found) + '">' +
          '<span class="scan-code">' + escape(scan.code) + '</span>' +
          '<span class="scan-arrow">→</span>' +
          '<span class="scan-result">' +
            (scan.found === null ? 'looking it up…'
            : scan.found ? escape(scan.bin.id) + ' · ' + escape(scan.bin.holds) + ', ' + escape(scan.bin.count) + ' · ' + escape(scan.bin.rack)
            : 'not found') +
          '</span>' +
        '</li>')
      .join('');

    const restock = station.restock;
    const card = this.root.querySelector('.restock');
    card.dataset.state = restock.state || 'queued';
    card.querySelector('.order-badge').textContent =
      restock.state === 'sending' ? 'Sending…'
      : restock.state === 'accepted' ? 'Accepted by Earth'
      : restock.state === 'rejected' ? 'Rejected (' + restock.code + ')'
      : 'Queued';

    this.root.dataset.status = scans.length && scans.every((scan) => scan.found) ? 'ok' : 'broken';
  },
};
