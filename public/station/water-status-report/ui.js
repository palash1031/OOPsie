// Reclaim's screen. mount() draws the frame and the tanks once; render() fills in
// the status line and the outbox: the daily report and tonight's crew digest.
station.ui = {
  root: null,

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  mount(root) {
    this.root = root;
    const { tanks } = station.config.water;
    root.dataset.status = 'broken';
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 7c7 9 12 16 12 22a12 12 0 0 1-24 0c0-6 5-13 12-22z"/><path d="M18 30a6 6 0 0 0 6 6"/></svg>' +
          '<div><h1>Reclaim</h1><p>Water Recycling, Station Localhost</p></div>' +
        '</div>' +
        '<p class="loop status-line"></p>' +
      '</header>' +
      '<section class="tanks">' +
        tanks.map((tank) =>
          '<div class="tank" data-tank="' + this.escape(tank.id) + '">' +
            '<div class="tank-glass"><div class="tank-fill" style="height: ' + Math.round((tank.litres / tank.capacity) * 100) + '%"></div></div>' +
            '<span class="tank-name">' + this.escape(tank.label) + '</span>' +
            '<span class="tank-level">' + tank.litres + ' of ' + tank.capacity + ' L</span>' +
          '</div>').join('') +
      '</section>' +
      '<section class="outbox"><h2>Reports</h2><ul></ul></section>';
    this.render();
  },

  render() {
    const water = station.water;
    const level = water.level();
    this.root.querySelector('.status-line').textContent = water.statusLine(level);

    const items = [
      { key: 'report', title: 'Daily water report', to: 'to Earth' },
      { key: 'digest', title: 'Crew digest', to: 'for Dr. Osei, tonight' },
    ].filter((item) => water.outbox[item.key]);
    this.root.querySelector('.outbox ul').innerHTML = items
      .map(({ key, title, to }) => {
        const sent = water.outbox[key];
        const status =
          sent.status === 'sent' ? 'Sent'
          : sent.status === 'rejected' ? 'Rejected: ' + this.escape(sent.error)
          : 'Sending…';
        return (
          '<li data-kind="' + key + '" data-status="' + sent.status + '">' +
            '<div class="outbox-top"><strong>' + title + '</strong><span class="label">' + to + '</span></div>' +
            '<p class="preview">' + this.escape(sent.text) + '</p>' +
            '<p class="verdict">' + status + '</p>' +
          '</li>'
        );
      })
      .join('');

    const all = Object.values(water.outbox);
    this.root.dataset.status = all.length && all.every((sent) => sent.status === 'sent') ? 'ok' : 'broken';
  },
};
