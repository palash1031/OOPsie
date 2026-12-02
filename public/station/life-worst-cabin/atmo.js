// Atmo: life support. It reads every cabin's CO2 from the sensors, and raises
// the worst-cabin alarm: the cabin with the most CO2, reported to Earth. The fan
// boost works from the same pick.
station.atmo = {
  /** The latest sensor sweep: { at, o2, pressureKpa, humidity, tempC, crew, cabins: [{ cabin, ppm }] }. */
  readings: null,
  /** The worst cabin, as the alarm last reported it: { cabin, ppm }. */
  alarm: null,
  /** What Earth made of the alarm: 'reporting', 'acknowledged' or 'rejected'. */
  alarmStatus: null,

  // The cabin with the most CO2 in a set of readings, each { cabin, ppm }.
  worst(readings) {
    const ppm = readings.map((r) => r.ppm).sort().pop();
    return readings.find((r) => r.ppm === ppm);
  },

  // Reads every cabin's sensors, through Earth's relay.
  async load(url = station.config.atmo.cabins) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('cabin sensors unavailable (' + response.status + ')');
    }
    const sweep = await response.json();
    return {
      ...sweep,
      // One CO2 reading per cabin, in parts per million.
      cabins: sweep.cabins.map((c) => ({ cabin: c.cabin, ppm: c.ppm })),
    };
  },

  // The worst-cabin alarm: picks the cabin with the most CO2, and tells Earth.
  async report(id, readings) {
    const worst = this.worst(readings);
    this.alarm = worst;
    this.alarmStatus = 'reporting';
    const response = await fetch(station.config.atmo.worst, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, cabin: worst.cabin, ppm: worst.ppm }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.alarmStatus = 'rejected';
      throw new Error('worst-cabin report rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.alarmStatus = 'acknowledged';
    return response.json();
  },

  /** Done once Earth has acknowledged the alarm and the fan boost. */
  settled() {
    return this.alarmStatus === 'acknowledged' && station.vent.status === 'boosting';
  },

  // Reads the sensors if it hasn't yet, then sends Earth whatever Earth hasn't acknowledged.
  async sync() {
    if (!this.readings) {
      try {
        this.readings = await this.load();
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    if (this.readings && this.alarmStatus !== 'acknowledged') {
      try {
        await this.report('worst-' + this.readings.at.replace(':', ''), this.readings.cabins);
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    if (this.readings && station.vent.status !== 'boosting') {
      try {
        await station.vent.boost();
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    station.ui.render();
  },
};
