// Reclaim: the water loop. Earth reads the tanks' sensors and plans the filter
// changes, and the dispenser tells Earth about every cup it pours.
station.water = {
  /** Tank levels from Earth, by tank id: { litres, capacity }. Null until they arrive. */
  levels: null,
  /** How much of the water loop's water is recovered, in percent, from the same sensors. Null until it arrives. */
  recovered: null,
  /** The next filter change Earth has planned: { filter, due }. */
  schedule: null,
  /** Cups waiting at the dispenser, first come first served: { id, crew, drink, ml, status }. */
  queue: [],

  // The tanks' levels and the loop's recovery, from Earth.
  async loadTanks() {
    const response = await fetch(station.config.water.api + '/tanks');
    if (!response.ok) throw await this.failure('tank readings unavailable', response);
    const { loop, tanks } = await response.json();
    this.recovered = loop.recovered;
    this.levels = Object.fromEntries(tanks.map((tank) => [tank.id, tank]));
  },

  // The next filter change Earth has planned.
  async loadSchedule() {
    const response = await fetch(station.config.water.api + '/filters/next');
    if (!response.ok) throw await this.failure('filter schedule unavailable', response);
    this.schedule = await response.json();
  },

  // Pours one cup and tells Earth, which keeps the count.
  async pour(order) {
    const response = await fetch(station.config.water.api + '/dispense', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: order.id, crew: order.crew, drink: order.drink, ml: order.ml }),
    });
    if (!response.ok) throw await this.failure('dispenser offline', response);
    order.status = 'poured';
  },

  // Pours the queue in order.
  async serve() {
    for (const order of this.queue) {
      if (order.status === 'waiting') await this.pour(order);
    }
  },

  // Earth's answer to a request that failed, as one line.
  async failure(what, response) {
    const reply = await response.json();
    return new Error(what + ' (' + response.status + '): ' + reply.error);
  },
};
