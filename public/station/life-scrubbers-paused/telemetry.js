// Life-support telemetry: Atmo's air readings, beamed to Earth. Mission Control
// watches the station's air from the ground, so every report also says whether
// the scrubbers are running or paused for maintenance.
station.telemetry = {
  /** The last report: 'sending', 'sent' or 'rejected'. */
  status: null,

  async report(id) {
    const readings = station.atmo.readings;
    this.status = 'sending';
    const response = await fetch(station.config.atmo.telemetry, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        o2: readings.o2,
        co2: readings.co2,
        scrubbers: station.atmo.inMaintenance() ? 'paused' : 'running',
      }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.status = 'rejected';
      throw new Error('telemetry rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.status = 'sent';
    return response.json();
  },
};
