// Sickbay's screen. mount() draws it once; render() redraws the live parts: the
// roster, the muster, and today's appointments.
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
        '<p class="muster" data-muster="pending"></p>' +
      '</header>' +
      '<section class="roster">' +
        '<div class="section-head"><h2>Roster</h2><span class="label">From Earth’s crew service</span></div>' +
        '<ul class="crew-list"></ul>' +
      '</section>' +
      '<section class="appointments">' +
        '<div class="section-head"><h2>Appointments</h2><span class="label">Today</span></div>' +
        '<ul class="schedule"></ul>' +
      '</section>';
    this.render();
  },

  render() {
    const med = station.med;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const roster = med.roster || [];
    const names = Object.fromEntries(roster.map((c) => [c.id, c.name]));

    const list = this.root.querySelector('.crew-list');
    if (med.roster) list.dataset.loaded = 'true';
    list.innerHTML = !med.roster
      ? '<li class="empty">Asking Earth for the roster…</li>'
      : roster.length
        ? roster.map((c) => '<li class="crew-row"><span class="name">' + escape(c.name) + '</span><span class="role">' + escape(c.role) + '</span></li>').join('')
        : '<li class="empty">No crew aboard</li>';

    const muster = this.root.querySelector('.muster');
    muster.dataset.muster = !med.mustered ? 'pending' : med.mustered.ok ? 'ok' : 'rejected';
    muster.textContent = 'Muster ' + roster.length + ' of ' + station.config.med.aboard + (med.mustered && !med.mustered.ok ? ' · rejected' : '');

    const schedule = med.schedule || [];
    this.root.querySelector('.schedule').innerHTML = !med.schedule
      ? '<li class="empty">Asking Earth for the schedule…</li>'
      : schedule.length
        ? schedule
            .map((a) => {
              const state = a.done ? 'done' : a.id === med.acked ? 'acked' : 'upcoming';
              return (
                '<li class="appointment" data-state="' + state + '">' +
                  '<span class="at">' + escape(a.at) + '</span>' +
                  '<span class="what">' + escape(a.what) + ' · ' + escape(names[a.crew] || a.crew) + '</span>' +
                  '<span class="state">' + (state === 'done' ? 'Done' : state === 'acked' ? 'Next · acknowledged' : 'Upcoming') + '</span>' +
                '</li>'
              );
            })
            .join('')
        : '<li class="empty">Nothing scheduled</li>';

    this.root.dataset.status = med.mustered && med.mustered.ok && med.acked ? 'ok' : 'broken';
  },
};
