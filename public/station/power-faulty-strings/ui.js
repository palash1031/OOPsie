// Gridline's screen, yellow-green on slate. mount() draws it once; render() redraws
// the live part from station.power: the solar strings, and the power budget.
station.ui = {
  root: null,

  mount(root) {
    this.root = root;
    root.dataset.view = station.config.power.view;
    root.innerHTML = '<div class="live"></div>';
    this.render();
  },

  // One array's strings: each one's health, and whether it's live on the bus or isolated.
  renderStrings(array) {
    const power = station.power;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    return power.strings
      .filter((string) => string.id.startsWith(array))
      .map((string) => {
        const live = power.active.some((a) => a.id === string.id);
        return (
          '<li class="string" data-string="' + escape(string.id) + '" data-fault="' + string.fault + '" data-live="' + live + '">' +
            '<span class="string-id">' + escape(string.id) + '</span>' +
            '<span class="string-kw">' + string.kw.toFixed(1) + ' kW</span>' +
            '<span class="string-health">' + (string.fault ? 'fault' : 'ok') + '</span>' +
            '<span class="string-bus">' + (!live ? 'isolated' : string.fault ? 'LIVE ⚠' : 'live') + '</span>' +
          '</li>'
        );
      })
      .join('');
  },

  renderHTML() {
    const power = station.power;
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

    const head =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 6 13 27h10l-3 15 15-22H25z"/></svg>' +
          '<div><h1>Gridline</h1><p>Power, Station Localhost</p></div>' +
        '</div>' +
        '<p class="sky" data-sky="' + (power.readAt ? 'sun' : 'unknown') + '">' + (power.readAt ? 'Sunlit · charging' : 'Grid state unknown') + '</p>' +
      '</header>';
    if (!power.readAt) return head + '<p class="waiting">Reading the solar strings from Earth…</p>';

    const solar = power.active.reduce((sum, string) => sum + string.kw, 0);
    const faulty = power.strings.filter((string) => string.fault);
    const counted = power.budgetKw === null ? '' : power.budgetKw.toFixed(1) + ' kW';
    const budget =
      power.budgetStatus === 'confirmed' ? [counted, 'Confirmed by Earth']
      : power.budgetStatus === 'rejected' ? ['Rejected', counted + ' counted']
      : ['…', 'Sending to Earth'];
    // An array with a faulty string comes first: that's the one the crew needs to see.
    const troubled = (array) => faulty.some((string) => string.id.startsWith(array));
    const order = station.config.power.arrays.slice().sort((a, b) => troubled(b) - troubled(a));
    const arrays = order.map((array) =>
      '<section class="array-panel" data-array="' + escape(array) + '">' +
        '<div class="panel-head"><h2>Array ' + escape(array) + '</h2><span class="label">Strings</span></div>' +
        '<ul class="strings">' + this.renderStrings(array) + '</ul>' +
      '</section>').join('');

    return (
      head +
      '<section class="tiles">' +
        '<div class="tile">' +
          '<span class="label">Solar</span><span class="value">' + solar.toFixed(1) + ' kW</span>' +
          '<span class="sub">from ' + power.active.length + ' live strings</span>' +
        '</div>' +
        '<div class="tile" data-faults="' + faulty.length + '">' +
          '<span class="label">Faults</span><span class="value">' + faulty.length + ' strings</span>' +
          '<span class="sub">' + (faulty.length ? 'since ' + escape(faulty[0].faultAt) + ' UTC' : 'All healthy') + '</span>' +
        '</div>' +
        '<div class="tile" data-budget="' + power.budgetStatus + '">' +
          '<span class="label">Power budget</span><span class="value">' + budget[0] + '</span>' +
          '<span class="sub">' + budget[1] + '</span>' +
        '</div>' +
      '</section>' +
      '<div class="arrays">' + arrays + '</div>'
    );
  },

  render() {
    const power = station.power;
    this.root.dataset.status = power.activeStatus === 'confirmed' && power.budgetStatus === 'confirmed' ? 'ok' : 'broken';
    this.root.querySelector('.live').innerHTML = this.renderHTML();
  },
};
