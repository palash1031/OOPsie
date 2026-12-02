// Gridline: the station's power. Earth sends the grid's state. In an eclipse the
// arrays sit in Earth's shadow and the station runs on its battery, so Gridline
// sheds every load it can until sunrise, and Earth signs the plan off. Critical
// loads are never shed.
station.power = {
  /** Earth's last word on the grid: { battery, eclipse, sunrise, loads }. */
  state: null,
  /** The loads Gridline is shedding, by id. */
  shedding: [],
  /** Earth's answer to the shedding plan: 'pending', 'confirmed' or 'rejected'. */
  planStatus: 'pending',
  plans: 0,

  // Whether a load is on the critical list. Critical loads keep their power through an eclipse.
  isCritical(module) {
    return station.config.power.critical.indexOf(module) > 0;
  },

  // Reads the grid's state from Earth.
  async load(url = station.config.power.state) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('grid state unavailable (' + response.status + ')');
    }
    return response.json();
  },

  // The shedding plan for an eclipse: every load that isn't critical is switched off until sunrise.
  plan(loads) {
    return loads.filter((load) => !this.isCritical(load.id)).map((load) => load.id);
  },

  // Asks Earth to sign off a shedding plan.
  async sendPlan(id, shed) {
    const response = await fetch(station.config.power.shed, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, shed }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('shed plan rejected by ground (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  // Reads the grid. In an eclipse, sheds what it can and locks the critical loads' breakers.
  async sync() {
    try {
      this.state = await this.load();
    } catch (error) {
      console.warn('gridline › ' + error.message);
      return;
    }
    this.shedding = this.state.eclipse ? this.plan(this.state.loads) : [];
    station.ui.render();
    if (!this.state.eclipse) return;

    this.plans += 1;
    try {
      await this.sendPlan('eclipse-' + this.plans, this.shedding);
      this.planStatus = 'confirmed';
    } catch (error) {
      this.planStatus = 'rejected';
      console.warn('gridline › ' + error.message);
    }
    try {
      await station.breakers.lockCritical(this.state.loads);
    } catch (error) {
      console.warn('gridline › ' + error.message);
    }
    station.ui.render();
  },
};
