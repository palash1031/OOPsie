// Atmo: life support. It reads the cabin air and the six hatches from the
// sensors, runs the leak check, and sends Earth the hourly pressure report.
// Both work out the leak rate the same way.
station.atmo = {
  /** The latest sensor sweep: { at, o2, pressureKpa, humidity, tempC, crew, hatches: [{ id, open, drop }] }. */
  readings: null,
  /** The last leak check: { rate, status }, with status 'reporting', 'reported' or 'rejected'. */
  leak: null,
  /** The hourly pressure report: 'sending', 'sent' or 'rejected'. */
  pressureStatus: null,

  // How fast the station is losing pressure through its open hatches, in kPa an hour: the sum of their pressure drops.
  leakRate(hatches) {
    return hatches.filter((h) => h.open).map((h) => h.drop).reduce((a, b) => a + b);
  },

  // Reads the air and every hatch, through Earth's relay.
  async load(url = station.config.atmo.hatches) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('hatch sensors unavailable (' + response.status + ')');
    }
    const sweep = await response.json();
    return {
      ...sweep,
      // Every hatch, open or sealed. Only an open hatch reports its pressure drop.
      hatches: sweep.hatches.map((h) => ({ id: h.id, open: h.open, drop: h.drop })),
    };
  },

  // The leak check: works out the leak rate across these hatches, shows it, and logs it with Earth.
  async leakCheck(id, hatches) {
    const rate = this.leakRate(hatches);
    this.leak = { rate, status: 'reporting' };
    station.ui.render();
    const response = await fetch(station.config.atmo.leak, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, rate }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.leak.status = 'rejected';
      throw new Error('leak check rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.leak.status = 'reported';
    return response.json();
  },

  // The hourly pressure report: cabin pressure and the leak rate, for Earth's records.
  async pressureReport(id) {
    const { pressureKpa, hatches } = this.readings;
    const report = { id, pressureKpa, leakRate: this.leakRate(hatches) };
    this.pressureStatus = 'sending';
    const response = await fetch(station.config.atmo.pressure, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.pressureStatus = 'rejected';
      throw new Error('pressure report rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.pressureStatus = 'sent';
    return response.json();
  },

  // Reads the sensors, then runs the leak check and sends the pressure report.
  async start() {
    this.readings = await this.load();
    station.ui.render();
    const stamp = this.readings.at.replace(':', '');
    await this.leakCheck('leak-' + stamp, this.readings.hatches);
    await this.pressureReport('pressure-' + stamp);
    station.ui.render();
  },
};
