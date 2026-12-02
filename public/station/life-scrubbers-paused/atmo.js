// Atmo: life support. It reads the air from the cabin sensors, runs the CO2
// scrubbers, and keeps Earth told about both. Eng. Toll's maintenance tool keeps
// its switch in atmo.maintenance: while maintenance is on, the scrubbers stay paused.
station.atmo = {
  /** The latest air readings: { at, o2, co2, co2History, pressureKpa, humidity, tempC, crew }. */
  readings: null,
  /** What the scrubbers are doing ('running' or 'paused'), why, and what Earth made of it. */
  scrubbers: { state: null, reason: null, ack: 'pending' },

  // Whether life support is in maintenance mode. The scrubbers and the telemetry both ask here.
  inMaintenance() {
    return !!localStorage.getItem('atmo.maintenance');
  },

  // Reads the air from the cabin sensors, through Earth's relay.
  async load() {
    const response = await fetch(station.config.atmo.readings);
    if (!response.ok) {
      throw new Error('air readings unavailable (' + response.status + ')');
    }
    return response.json();
  },

  // Runs the scrubbers, unless life support is in maintenance mode: then they stay paused, and Earth is told why.
  async start() {
    const command = this.inMaintenance() ? { action: 'pause', reason: 'maintenance' } : { action: 'start' };
    this.scrubbers = { state: command.action === 'pause' ? 'paused' : 'running', reason: command.reason, ack: 'pending' };
    station.ui.render();
    const response = await fetch(station.config.atmo.scrubbers, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.scrubbers.ack = 'rejected';
      throw new Error('scrubber command rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.scrubbers.ack = 'acknowledged';
    return response.json();
  },

  /** Done once Earth has acknowledged the scrubbers and taken the telemetry. */
  settled() {
    return this.scrubbers.ack === 'acknowledged' && station.telemetry.status === 'sent';
  },

  // Reads the air if it hasn't yet, then sends Earth whatever Earth hasn't taken.
  async sync() {
    if (!this.readings) {
      try {
        this.readings = await this.load();
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    if (this.scrubbers.ack !== 'acknowledged') {
      try {
        await this.start();
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    if (this.readings && station.telemetry.status !== 'sent') {
      try {
        await station.telemetry.report('tm-' + this.readings.at.replace(':', ''));
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    station.ui.render();
  },
};
