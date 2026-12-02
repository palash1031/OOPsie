// Life-support telemetry: the cabins' average CO2, beamed to Earth. Mission
// Control watches the station's air from the ground.
station.telemetry = {
  /** The last report: 'sending', 'sent' or 'rejected'. */
  status: null,

  async send(id, values) {
    this.status = 'sending';
    const response = await fetch(station.config.atmo.telemetry, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, co2: station.atmo.average(values) }),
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
