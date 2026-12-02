// Sickbay's screen. mount() draws it once. renderBoard() draws the vitals board,
// one card per crew member; render() keeps the handoff's status up to date.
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
        '<p class="count" data-count="pending">Reading the board…</p>' +
      '</header>' +
      '<section class="vitals">' +
        '<div class="section-head"><h2>Vitals board</h2><span class="label">Acknowledge your vitals</span></div>' +
        '<ul class="board"></ul>' +
      '</section>' +
      '<section class="handoff">' +
        '<span class="label">Shift handoff</span>' +
        '<p class="handoff-line"></p>' +
      '</section>';
    root.querySelector('.board').addEventListener('click', (event) => {
      const button = event.target.closest('.ack-btn');
      if (!button) return;
      station.med
        .ack(button.dataset.crew)
        .then(() => {
          button.disabled = true;
          button.textContent = 'Acknowledged ✓';
        })
        .catch((error) => console.warn('sickbay › ' + error.message));
    });
    this.render();
  },

  // One crew member's card: their name, vitals, the Acknowledge button, and Dr. Osei's note.
  card(c) {
    const escape = (value) => String(value).replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';');
    const acked = station.med.acked.includes(c.id);
    return (
      '<li class="crew-card" data-crew="' + escape(c.id) + '">' +
        '<span class="name">' + escape(c.name) + '</span>' +
        '<span class="reading">HR ' + escape(c.hr) + ' · SpO₂ ' + escape(c.spo2) + '%</span>' +
        '<button type="button" class="ack-btn" data-crew="' + escape(c.id) + '"' + (acked ? ' disabled' : '') + '>' + (acked ? 'Acknowledged ✓' : 'Acknowledge') + '</button>' +
        (c.note ? '<p class="note">' + c.note + '</p>' : '') +
      '</li>'
    );
  },

  // The vitals board, then a check that every crew member made it onto it.
  renderBoard() {
    const { crew } = station.med;
    const board = this.root.querySelector('.board');
    board.innerHTML = crew.map((c) => this.card(c)).join('');
    const shown = board.querySelectorAll('.crew-card').length;
    board.dataset.shown = shown;
    const count = this.root.querySelector('.count');
    count.dataset.count = shown < crew.length ? 'short' : 'full';
    count.textContent = shown + ' of ' + crew.length + ' crew';
    if (shown < crew.length) console.warn('sickbay › rendered ' + shown + ' of ' + crew.length + ' crew cards');
  },

  render() {
    const med = station.med;
    const line = this.root.querySelector('.handoff-line');
    line.dataset.handoff = !med.handedOff ? 'pending' : med.handedOff.ok ? 'sent' : 'rejected';
    line.textContent = !med.handedOff
      ? 'Sending the handoff to the flight surgeon…'
      : med.handedOff.ok
        ? 'With the flight surgeon'
        : 'Turned down by the flight surgeon (' + med.handedOff.status + ')';
    this.root.dataset.status = med.handedOff && med.handedOff.ok ? 'ok' : 'broken';
  },
};
