// The eclipse breaker locks. While the station runs on its battery, the breakers
// of the critical loads are locked closed, so nobody can switch one off by accident.
// Earth keeps the list, and won't sign off an eclipse without it.
station.breakers = {
  /** The loads whose breakers Gridline locked, by id. */
  locked: [],
  /** Earth's answer: 'pending', 'confirmed' or 'rejected'. */
  status: 'pending',
  requests: 0,

  async lockCritical(loads) {
    const locks = loads.filter((load) => station.power.isCritical(load.id)).map((load) => load.id);
    this.locked = locks;
    this.requests += 1;
    const response = await fetch(station.config.power.locks, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'locks-' + this.requests, locks }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.status = 'rejected';
      throw new Error('breaker locks rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.status = 'confirmed';
    return response.json();
  },
};
