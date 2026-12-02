// Sickbay's screen. mount() draws it once; render() redraws the live parts: a card
// for each crew member on Earth's roster, with Dr. Osei's picks highlighted, and
// the checkup.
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
        '<p class="room"></p>' +
      '</header>' +
      '<section class="crew">' +
        '<div class="section-head"><h2>Crew</h2><span class="label">Earth’s roster</span></div>' +
        '<ul class="crew-cards"></ul>' +
      '</section>' +
      '<section class="checkup">' +
        '<div class="section-head"><h2>Checkup</h2><span class="booking" data-booking="pending"></span></div>' +
        '<p class="selected-line"></p>' +
        '<p class="report-line"></p>' +
      '</section>';
    this.render();
  },

  // A card for each crew member, then Dr. Osei's picks highlighted.
  renderCards() {
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const list = this.root.querySelector('.crew-cards');
    list.innerHTML = station.med.roster
      .map((c) => '<li class="crew-card" data-crew-id="' + escape(c.id) + '"><span class="name">' + escape(c.name) + '</span><span class="role">' + escape(c.role) + '</span></li>')
      .join('');
    for (const card of list.querySelectorAll('.crew-card')) {
      card.classList.toggle('selected', station.med.isSelected(card.dataset.crewId));
    }
  },

  // The crew cards' ids, as the cards carry them.
  cardIds() {
    return [...this.root.querySelectorAll('.crew-card')].map((card) => card.dataset.crewId);
  },

  render() {
    const med = station.med;
    this.renderCards();
    this.root.querySelector('.room').textContent = 'Room ' + med.room;
    this.root.querySelector('.selected-line').textContent = 'Selected: ' + med.checkupCrew().length + ' · Room ' + med.room;

    const booking = this.root.querySelector('.booking');
    booking.dataset.booking = !med.booking ? 'pending' : med.booking.ok ? 'booked' : 'rejected';
    booking.textContent = !med.booking ? 'Booking…' : med.booking.ok ? 'Booked for ' + med.booking.at + ' UTC' : 'Rejected';

    const report = this.root.querySelector('.report-line');
    report.dataset.report = !med.report ? 'pending' : med.report.ok ? 'sent' : 'rejected';
    report.textContent = !med.report
      ? 'Telling Earth who’s in room ' + med.room + '…'
      : med.report.ok
        ? 'Earth knows who’s in room ' + med.room
        : 'Room report turned down by Earth (' + med.report.status + ')';

    this.root.dataset.status = med.booking && med.booking.ok && med.report && med.report.ok ? 'ok' : 'broken';
  },
};
