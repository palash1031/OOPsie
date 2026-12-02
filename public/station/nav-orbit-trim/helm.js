// Helm: the station's thrusters. Earth clears every firing before the thrusters
// go: the crew's orbit trims, station-keeping's nudges, and any burn an engineer
// fires by hand.
station.helm = {
  /** The orbit, as Earth's tracking last saw it. */
  orbit: null,
  /** The last firing Helm asked Earth to clear, by id. */
  sent: {},
  /** Firings Earth cleared, by id. */
  cleared: {},
  /** Why Earth aborted a firing, by id. */
  aborted: {},

  // How hard the thrusters push in each mode, as a percentage of full thrust.
  thrustFor(mode) {
    let power = 0;
    switch (mode) {
      case 'fine':
        power = 5;
      case 'coarse':
        power = 50;
        break;
    }
    return power;
  },

  // Reads the station's orbit from Earth's tracking. Its time is Helm's station time.
  async loadOrbit() {
    const response = await fetch(station.config.nav.orbit);
    if (!response.ok) {
      throw new Error('orbit unavailable (' + response.status + ')');
    }
    const data = await response.json();
    return { at: new Date(data.generatedAt), periapsisKm: data.periapsisKm, apoapsisKm: data.apoapsisKm };
  },

  // Asks Earth to clear one firing. Earth fires it, or aborts it with a reason.
  async send(firing) {
    this.sent[firing.id] = firing;
    const response = await fetch(station.config.nav.thrust, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(firing),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('Earth aborted ' + firing.id + ' (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  // The crew's orbit trim: a short burn in the mode they picked.
  async trim(plan) {
    const power = this.thrustFor(plan.mode);
    return this.send({ id: plan.id, kind: 'burn', mode: plan.mode, power });
  },

  // A burn fired by hand, in any mode. Engineers use it from the Console.
  async fire(id, mode) {
    return this.send({ id, kind: 'burn', mode, power: this.thrustFor(mode) });
  },

  // Runs one firing, and keeps Earth's answer for the screen.
  async attempt(id, firing) {
    try {
      await firing();
      this.cleared[id] = true;
      delete this.aborted[id];
    } catch (error) {
      this.aborted[id] = error.message;
      console.warn('helm › ' + error.message);
    }
  },

  /** Done once Earth has cleared the trim and the next nudge. */
  settled() {
    const nav = station.config.nav;
    return !!this.cleared[nav.trim.id] && !!this.cleared[nav.keeping.id];
  },

  // Reads the orbit once, then asks Earth again for each firing it hasn't cleared yet.
  async sync() {
    if (!this.orbit) {
      try {
        this.orbit = await this.loadOrbit();
      } catch (error) {
        console.warn('helm › ' + error.message);
      }
    }
    const nav = station.config.nav;
    if (!this.cleared[nav.trim.id]) {
      await this.attempt(nav.trim.id, () => this.trim(nav.trim));
    }
    if (!this.cleared[nav.keeping.id]) {
      await this.attempt(nav.keeping.id, () => station.keeping.nudge());
    }
    station.ui.render();
  },
};
