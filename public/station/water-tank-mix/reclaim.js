// Reclaim: the water loop. Potable water, grey water and brine share one bladder,
// so their fractions always add up to the whole of it. The dispenser only pours
// from a calibrated bladder, and Earth gets a water report every day.
station.water = {
  /** The bladder's tanks, from Earth's sensors: { id, label, fraction }. */
  tanks: [],
  /** The bladder's size in litres. */
  litres: 0,
  /** Cups waiting at the dispenser, first come first served: { id, crew, drink, ml, status }. */
  queue: [],
  /** The dispenser won't pour from a bladder that fails its calibration check. */
  locked: false,
  /** Earth has taken today's water report. */
  reported: false,

  // Whether two readings agree, within the sensors' tolerance.
  near(a, b) {
    return Math.abs(a - b) < 1e-9;
  },

  sum(tanks) {
    return tanks.reduce((total, tank) => total + tank.fraction, 0);
  },

  // The calibration check: the tanks share one bladder, so their fractions add up to 1.
  calibrated(tanks) {
    const sum = this.sum(tanks);
    return sum === 1;
  },

  // The urine processor is steady when what goes in comes out, as water or brine.
  processorSteady({ inflow, water, brine }) {
    return this.near(inflow, water + brine);
  },

  // The dispenser pours from the potable tank, once the bladder is calibrated.
  canDispense() {
    const potable = this.tanks.find((tank) => tank.id === 'A');
    return this.calibrated(this.tanks) && !!potable && potable.fraction > 0;
  },

  // The bladder's readings, from Earth. Reclaim checks the calibration as they come in.
  async loadTanks() {
    const response = await fetch(station.config.water.tanks);
    if (!response.ok) {
      throw new Error('no tank readings from Earth (' + response.status + ')');
    }
    const bladder = await response.json();
    this.litres = bladder.litres;
    this.tanks = bladder.tanks;
    if (!this.calibrated(this.tanks)) {
      console.warn('reclaim › calibration failed: sum ' + this.sum(this.tanks));
    }
    return this.tanks;
  },

  // The daily water report to Earth: the bladder's fractions, and whether they're calibrated.
  async report(id = station.config.water.reportId, tanks = this.tanks) {
    const response = await fetch(station.config.water.report, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, fractions: tanks.map((tank) => tank.fraction), calibrated: this.calibrated(tanks) }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('water report rejected by Earth (' + response.status + '): ' + reply.error);
    }
    this.reported = true;
    return response.json();
  },

  // Pours one cup and tells Earth, which keeps the count.
  async pour(order) {
    const response = await fetch(station.config.water.dispense, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: order.id, crew: order.crew, drink: order.drink, ml: order.ml }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('dispenser rejected by Earth (' + response.status + '): ' + reply.error);
    }
    order.status = 'poured';
  },

  // Pours the queue in order, unless the dispenser is locked.
  async serve() {
    this.locked = !this.canDispense();
    if (this.locked) return;
    for (const order of this.queue) {
      if (order.status === 'waiting') await this.pour(order);
    }
  },
};
