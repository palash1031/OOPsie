// Gridline: the station's power. Every orbit the station passes through Earth's
// shadow, and the battery has to be full before each eclipse. So Gridline asks
// Earth for the eclipse schedule, and sends back a charge plan for it. It keeps a
// copy of the schedule between shifts, so Earth only sends it again when it changes.
station.power = {
  /** Earth's last word on the grid: { battery, solarKw, at }. */
  grid: null,
  /** The eclipses ahead: [{ id, starts, ends }]. Null until Gridline has asked. */
  upcoming: null,
  /** Earth's answer to the charge plan: 'pending', 'confirmed' or 'rejected'. */
  planStatus: 'pending',
  /** When the battery will be full, once Earth confirms the plan. */
  fullBy: null,

  // Reads the grid's state from Earth.
  async load() {
    const response = await fetch(station.config.power.state);
    if (!response.ok) {
      throw new Error('grid state unavailable (' + response.status + ')');
    }
    this.grid = await response.json();
    station.ui.render();
  },

  // The eclipse schedule. With a cached copy, Gridline only asks Earth whether it has changed:
  // 304 Not Modified means "you already have this version, use your copy".
  async eclipses(cache) {
    const headers = {};
    if (cache.etag) headers['If-None-Match'] = cache.etag;
    const response = await fetch(station.config.power.eclipses, { headers });
    if (response.status === 304) return cache.body;
    if (!response.ok) {
      throw new Error('eclipse schedule unavailable (' + response.status + ')');
    }
    return (await response.json()).eclipses;
  },

  // The battery's charge plan: full before every eclipse. Earth won't sign it off without the schedule.
  async planCharge(id, cache = station.config.power.eclipseCache) {
    const eclipses = await this.eclipses(cache);
    if (!eclipses) console.warn('gridline › eclipse schedule unavailable');
    this.upcoming = eclipses || [];
    station.ui.render();

    const response = await fetch(station.config.power.chargePlan, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, battery: this.grid.battery, eclipses: this.upcoming }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.planStatus = 'rejected';
      station.ui.render();
      throw new Error('charge plan rejected by ground (' + response.status + '): ' + reply.error);
    }
    const plan = await response.json();
    this.planStatus = 'confirmed';
    this.fullBy = plan.fullBy;
    station.ui.render();
    return plan;
  },
};
