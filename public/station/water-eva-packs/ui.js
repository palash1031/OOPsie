// Reclaim's screen. mount() draws the header and the tanks once; render() fills in
// the EVA water packs and the fountain as their fills come back from Earth.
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
        '<p class="loop">Water loop 93% recovered</p>' +
      '</header>' +
      '<section class="tanks">' +
        tanks.map((tank) =>
          '<div class="tank" data-tank="' + this.escape(tank.id) + '">' +
            '<div class="tank-glass"><div class="tank-fill" style="height: ' + Math.round((tank.litres / tank.capacity) * 100) + '%"></div></div>' +
            '<span class="tank-name">' + this.escape(tank.label) + '</span>' +
            '<span class="tank-level">' + tank.litres + ' of ' + tank.capacity + ' L</span>' +
          '</div>').join('') +
      '</section>' +
      '<section class="eva"></section>' +
      '<section class="fountain"></section>';
    this.render();
  },

  render() {
    const water = station.water;
    const { crew } = station.config.water;

    const plan = water.plan;
    const packs = plan ? plan.packs.map((pack) => ({ crew: pack.crew, fill: water.fills[plan.eva + '-' + pack.crew] })) : [];
    this.root.querySelector('.eva').innerHTML =
      '<div class="panel-top"><h2>EVA water packs</h2><span class="label">' + (plan ? this.escape(plan.eva) : 'Asking Earth…') + '</span></div>' +
      '<ul class="packs">' +
        packs.map(({ crew: who, fill }) =>
          '<li data-crew="' + this.escape(who) + '" data-status="' + (fill ? fill.status : 'waiting') + '">' +
            this.escape(crew[who] || who) + ' · ' +
            (!fill ? 'waiting for the plan'
              : fill.status === 'filling' ? 'filling ' + fill.ml + ' ml…'
              : 'pack filled ' + fill.ml + ' ml · ' + (fill.status === 'filled' ? 'ready' : 'rejected')) +
          '</li>').join('') +
      '</ul>';

    const quick = water.fills['QF-FOUNTAIN'];
    const fountain = this.root.querySelector('.fountain');
    fountain.dataset.status = quick ? quick.status : 'waiting';
    fountain.innerHTML =
      '<span class="label">Fountain</span>' +
      '<strong>Quick fill · ' +
        (!quick || quick.status === 'filling' ? 'priming…' : quick.ml + ' ml · ' + (quick.status === 'filled' ? 'poured' : 'rejected')) +
      '</strong>';

    const fills = Object.values(water.fills);
    this.root.dataset.status = fills.length && fills.every((fill) => fill.status === 'filled') ? 'ok' : 'broken';
  },
};
