// Dockmaster's screen. mount() draws the frame once; render() updates the hatches,
// the last hatch command and the suits from station.dock and station.suits.
station.ui = {
  root: null,

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  /** TOLL → Toll. */
  name(word) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  },

  mount(root) {
    this.root = root;
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="7"/><path d="M24 9v8M24 31v8M9 24h8M31 24h8"/></svg>' +
          '<div><h1>Dockmaster</h1><p>Airlock &amp; Docking, Station Localhost</p></div>' +
        '</div>' +
        '<p class="crew-pill">Between hatches: ' + station.config.dock.crew.map((c) => this.name(c)).join(', ') + '</p>' +
      '</header>' +
      '<section class="hatches">' +
        '<h2>Hatches</h2>' +
        '<ul class="hatch-list"></ul>' +
        '<p class="command" data-state="pending">No commands yet</p>' +
      '</section>' +
      '<section class="suits"><h2>EVA suits</h2><ul class="suit-list"></ul></section>';
    this.render();
  },

  render() {
    const dock = station.dock;
    const suits = station.suits;
    const command = dock.command;
    const reported = Object.values(suits.reported);
    this.root.dataset.status =
      command && command.state === 'done' && reported.length && reported.every((r) => r.updated) ? 'ok' : 'broken';

    this.root.querySelector('.hatch-list').innerHTML = dock.hatches
      .map(
        (hatch) =>
          '<li data-open="' + hatch.open + '"><b>Hatch ' + this.escape(hatch.id) + '</b><span>' + this.escape(hatch.side) + '</span>' +
          '<span class="hatch-state">' + (hatch.open ? 'open' : 'closed') + '</span></li>',
      )
      .join('');

    const line = this.root.querySelector('.command');
    line.dataset.state = command ? command.state : 'pending';
    line.textContent = !command
      ? 'No commands yet'
      : 'Hatch ' + command.hatch + ' · ' + command.action + ' · ' +
        (command.state === 'done' ? 'done' : command.state === 'refused' ? 'refused (' + command.status + ')' : 'sending…');

    this.root.querySelector('.suit-list').innerHTML = Object.entries(suits.reported)
      .map(([id, report]) => {
        const owner = suits.owner(id);
        return (
          '<li><b>' + this.escape(id) + (owner ? ' (' + this.escape(this.name(owner)) + ')' : '') + '</b> · ' + this.escape(report.status) +
          '<span class="suit-state" data-updated="' + report.updated + '">' + (report.updated ? 'Updated' : 'Not updated') + '</span></li>'
        );
      })
      .join('');
  },
};
