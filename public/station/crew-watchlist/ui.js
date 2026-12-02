// Sickbay's screen. mount() draws it once; render() redraws the live parts from
// station.med: a card for each crew member on the watchlist, and the daily report.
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
        '<p class="watching"></p>' +
      '</header>' +
      '<section class="watchlist">' +
        '<div class="section-head"><h2>Watchlist</h2><span class="label">Latest vitals from Earth</span></div>' +
        '<ul class="cards"></ul>' +
      '</section>' +
      '<section class="report">' +
        '<span class="label">Daily report</span>' +
        '<p class="report-line"></p>' +
      '</section>';
    this.render();
  },

  // A reading as the cards show it: heart rate, blood oxygen and temperature.
  formatVitals(reading) {
    const temp = station.config.med.temp === 'F' ? (reading.temp * 1.8 + 32).toFixed(1) + ' °F' : reading.temp.toFixed(1) + ' °C';
    return 'HR ' + reading.hr + ' · SpO₂ ' + reading.spo2 + '% · ' + temp;
  },

  render() {
    const med = station.med;
    const { crew } = station.config.med;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const watched = med.watchlist();

    const cards = watched.map((id) => {
      const known = crew[id];
      const reading = med.vitals[id];
      const state = !(id in med.vitals) ? 'pending' : reading ? 'ok' : 'missing';
      return (
        '<li class="watch-card" data-vitals="' + state + '">' +
          '<span class="who">' + escape(known ? known.name : id) + '</span>' +
          (known ? '<span class="role">' + escape(known.role) + '</span>' : '') +
          '<span class="reading">' + (state === 'ok' ? escape(this.formatVitals(reading)) : state === 'pending' ? 'Reading vitals…' : 'no data') + '</span>' +
          (state === 'ok' ? '<span class="as-of">as of ' + escape(reading.at.slice(11, 16)) + ' UTC</span>' : '') +
        '</li>'
      );
    });
    this.root.querySelector('.cards').innerHTML = cards.join('') || '<li class="empty">Nobody on the watchlist</li>';
    this.root.querySelector('.watching').textContent = 'Watching ' + watched.length + ' crew';

    const line = this.root.querySelector('.report-line');
    line.dataset.report = !med.report ? 'pending' : med.report.filed ? 'filed' : 'rejected';
    line.textContent = !med.report
      ? 'Filing today’s report with the flight surgeon…'
      : med.report.filed
        ? 'Filed with the flight surgeon'
        : 'Turned down by the flight surgeon (' + med.report.status + ')';

    const everyone = watched.length > 0 && watched.every((id) => med.vitals[id]);
    this.root.dataset.status = everyone && med.report && med.report.filed ? 'ok' : 'broken';
  },
};
