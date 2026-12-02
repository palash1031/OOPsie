// Helm: the station's burns. Earth plans them and sends the plan down; Helm
// arms the next burn with Earth, and shares its window with Mission Control's
// calendar so the antennas stay on the station while it fires.
station.helm = {
  burns: [],
  /** Earth's clock when it sent the plan. Helm shows station time from data, never from the PC's clock. */
  stationTime: null,
  /** Burn ids Earth has armed. */
  armed: {},
  lastError: null,

  // One burn from Earth's plan, as Helm uses it. Every part of Helm gets its Date from here.
  parseBurn(raw) {
    return { id: raw.id, kind: raw.kind, at: new Date(raw.at), dv: raw.dv };
  },

  // Reads a burn plan from Earth.
  async load(url = station.config.nav.feed) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('burn plan unavailable (' + response.status + ')');
    }
    const plan = await response.json();
    return {
      generatedAt: new Date(plan.generatedAt),
      // Keep only the fields Helm uses.
      burns: plan.burns.map((b) => this.parseBurn({ id: b.id, kind: b.kind, at: b.at, dv: b.dv })),
    };
  },

  next() {
    return this.burns[0] || null;
  },

  async arm(burn) {
    const response = await fetch(station.config.nav.arm, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: burn.id, at: burn.at.getTime() }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('arm rejected by ground (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  /** Done once the next burn is armed and its window is on Mission Control's calendar. */
  settled() {
    const burn = this.next();
    return !!burn && !!this.armed[burn.id] && !!station.calendar.shared[burn.id];
  },

  // Reads the plan again, then shares the next window and arms the next burn, whichever isn't done yet.
  async sync() {
    try {
      const plan = await this.load();
      this.burns = plan.burns;
      this.stationTime = plan.generatedAt;
    } catch (error) {
      console.warn('helm › ' + error.message);
    }
    const burn = this.next();
    if (burn && !station.calendar.shared[burn.id]) {
      try {
        await station.calendar.shareWindow(burn);
      } catch (error) {
        console.warn('helm › ' + error.message);
      }
    }
    if (burn && !this.armed[burn.id]) {
      try {
        await this.arm(burn);
        this.armed[burn.id] = true;
        this.lastError = null;
      } catch (error) {
        this.lastError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    station.ui.render();
  },
};
