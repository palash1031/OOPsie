// Sickbay's screen. mount() draws it once; render() redraws the live parts:
// tonight's bunks, the night watch, and what Earth made of them.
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
        '<p class="tonight"></p>' +
      '</header>' +
      '<section class="rota">' +
        '<div class="section-head"><h2>Sleep rota</h2><span class="label sent" data-sent="pending"></span></div>' +
        '<ul class="bunks"></ul>' +
      '</section>' +
      '<section class="watch">' +
        '<div class="section-head"><h2>Night watch</h2><span class="label confirmed" data-watch="pending"></span></div>' +
        '<p class="awake"></p>' +
      '</section>';
    this.render();
  },

  // Tonight's bunks, as the rota has them.
  renderRota() {
    const { crew, lightsOut } = station.config.med;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    return station.rota.slots
      .map((slot, i) => {
        const who = slot.crew;
        return (
          '<li class="bunk" data-crew="' + escape(who || '') + '">' +
            '<span class="bunk-no">Bunk ' + (i + 1) + '</span>' +
            '<span class="who">' + (who ? escape(crew[who] || who) : 'free') + '</span>' +
            '<span class="lights">lights out ' + escape(lightsOut[i]) + '</span>' +
          '</li>'
        );
      })
      .join('');
  },

  render() {
    const { rota } = station;
    const { crew, tonight } = station.config.med;
    this.root.querySelector('.tonight').textContent = tonight.label;
    this.root.querySelector('.bunks').innerHTML = this.renderRota();

    const awake = rota.awake();
    this.root.querySelector('.awake').textContent = awake ? 'Awake: ' + (crew[awake.crew] || awake.crew) + ' until ' + awake.until : 'Nobody on watch';

    const sent = this.root.querySelector('.sent');
    sent.dataset.sent = !rota.sent ? 'pending' : rota.sent.ok ? 'ok' : 'rejected';
    sent.textContent = !rota.sent ? 'Sending to Earth…' : rota.sent.ok ? 'Earth has it' : 'Rejected by Earth (' + rota.sent.status + ')';
    const watch = this.root.querySelector('.confirmed');
    watch.dataset.watch = !rota.watch ? 'pending' : rota.watch.ok ? 'ok' : 'rejected';
    watch.textContent = !rota.watch ? 'Telling Earth…' : rota.watch.ok ? 'Confirmed by Earth' : 'Rejected by Earth (' + rota.watch.status + ')';

    this.root.dataset.status = rota.sent && rota.sent.ok && rota.watch && rota.watch.ok ? 'ok' : 'broken';
  },
};
