// Reclaim: the water loop. The tanks, today's water use (Earth keeps the count),
// and the dispenser's queue. The dispenser's ration rule and its pour are in rations.js.
station.water = {
  /** Millilitres each crew member has had today, as Earth counts them. */
  usage: {},
  /** Cups waiting at the dispenser, first come first served: { id, crew, drink, ml, status }. */
  queue: [],
  /** The dispenser stops at a refused cup until someone sorts it out. */
  locked: false,

  // Today's water use, from Earth.
  async loadUsage() {
    const response = await fetch(station.config.water.usage);
    if (!response.ok) {
      throw new Error('no water use from Earth (' + response.status + ')');
    }
    const today = await response.json();
    this.usage = today.used;
    return today;
  },

  /** Millilitres this crew member has had today. */
  used(crew) {
    return this.usage[crew] || 0;
  },

  // Pours the queue in order.
  async serve() {
    for (const order of this.queue) {
      if (order.status !== 'waiting') continue;
      if (!(await this.pour(order))) {
        this.locked = true;
        break;
      }
    }
  },
};
