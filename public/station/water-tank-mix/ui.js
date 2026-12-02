// Reclaim's screen. mount() draws the frame once; render() fills in the bladder,
// the calibration banner and the dispenser's queue as they change.
station.ui = {
  root: null,

  escape(value) {
    return String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  },

  mount(root) {
    this.root = root;
    root.dataset.status = 'broken';
    root.innerHTML =
      '<header class="head">' +
        '<div class="title">' +
          '<svg class="badge" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 7c7 9 12 16 12 22a12 12 0 0 1-24 0c0-6 5-13 12-22z"/><path d="M18 30a6 6 0 0 0 6 6"/></svg>' +
          '<div><h1>Reclaim</h1><p>Water Recycling, Station Localhost</p></div>' +
        '</div>' +
        '<p class="loop"></p>' +
      '</header>' +
      '<p class="banner" role="alert" hidden></p>' +
      '<section class="bladder"><div class="panel-top"><h2>Shared bladder</h2><span class="label"></span></div><div class="tanks"></div></section>' +
      '<section class="dispenser"></section>';
    this.render();
  },

  render() {
    const water = station.water;
    const { crew, processor } = station.config.water;

    this.root.querySelector('.loop').textContent =
      'Urine processor ' + (water.processorSteady(processor) ? 'steady' : 'unsteady') + ' · ' + processor.inflow + ' L/h';

    this.root.querySelector('.bladder .label').textContent = water.litres ? water.litres + ' L' : 'Reading sensors…';
    this.root.querySelector('.tanks').innerHTML = water.tanks
      .map((tank) =>
        '<div class="tank" data-tank="' + this.escape(tank.id) + '">' +
          '<div class="tank-glass"><div class="tank-fill" style="height: ' + Math.round(tank.fraction * 100) + '%"></div></div>' +
          '<span class="tank-name">' + this.escape(tank.id + ' · ' + tank.label) + '</span>' +
          '<span class="tank-level">' + tank.fraction + ' · ' + Math.round(tank.fraction * water.litres) + ' L</span>' +
        '</div>')
      .join('');

    const banner = this.root.querySelector('.banner');
    banner.hidden = !water.locked;
    banner.textContent = water.locked ? 'Calibration check failed: fractions sum to ' + water.sum(water.tanks) + ', expected 1' : '';

    const waiting = water.queue.some((order) => order.status === 'waiting');
    const state = water.locked ? 'locked' : waiting ? 'starting' : 'ready';
    const dispenser = this.root.querySelector('.dispenser');
    dispenser.dataset.state = state;
    dispenser.innerHTML =
      '<div class="panel-top"><h2>Dispenser</h2><span class="state">' + { locked: 'Locked', starting: 'Warming up', ready: 'Ready' }[state] + '</span></div>' +
      '<ol class="queue">' +
        water.queue.map((order) =>
          '<li data-order="' + this.escape(order.id) + '" data-status="' + order.status + '">' +
            this.escape(crew[order.crew] || order.crew) + ' · ' + this.escape(order.drink.charAt(0).toUpperCase() + order.drink.slice(1)) + ' ' + order.ml + ' ml · ' +
            '<span class="verdict">' + (order.status === 'poured' ? 'Poured' : 'Waiting') + '</span>' +
          '</li>').join('') +
      '</ol>';

    this.root.dataset.status = state === 'ready' && water.reported ? 'ok' : 'broken';
  },
};
