// Atmo: life support. It reads the air from the cabin sensors and averages the
// cabins' CO2. The screen, the scrubber controller and the telemetry to Earth
// all work from that average.
station.atmo = {
  /** The latest sensor sweep: { at, o2, pressureKpa, humidity, tempC, crew, cabins: [{ cabin, co2, status }] }. */
  readings: null,

  // The mean of the cabins' CO2 readings, in %. A sensor that's offline sends '--' instead of a number, and is skipped.
  average(values) {
    let sum = 0;
    let count = 0;
    for (const raw of values) {
      const value = Number(raw);
      if (value === NaN) continue;
      sum += value;
      count += 1;
    }
    return sum / count;
  },

  // Reads every cabin's sensors, through Earth's relay.
  async load(url = station.config.atmo.sensors) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('cabin sensors unavailable (' + response.status + ')');
    }
    const sweep = await response.json();
    return {
      ...sweep,
      // One CO2 reading per cabin. A sensor that's offline sends '--' until it's back.
      cabins: sweep.cabins.map((c) => ({ cabin: c.cabin, co2: c.co2, status: c.status })),
    };
  },

  /** Every cabin's CO2 reading in a sweep, as its sensor sent it. */
  co2Values(sweep = this.readings) {
    return sweep ? sweep.cabins.map((c) => c.co2) : [];
  },

  /** Done once Earth has taken the scrubber rate and the telemetry. */
  settled() {
    return station.scrubber.status === 'set' && station.telemetry.status === 'sent';
  },

  // Reads the sensors if it hasn't yet, then sends Earth whatever Earth hasn't taken.
  async sync() {
    if (!this.readings) {
      try {
        this.readings = await this.load();
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    if (this.readings && station.scrubber.status !== 'set') {
      try {
        await station.scrubber.adjust(this.co2Values());
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    if (this.readings && station.telemetry.status !== 'sent') {
      try {
        await station.telemetry.send('tm-' + this.readings.at.replace(':', ''), this.co2Values());
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    station.ui.render();
  },
};
