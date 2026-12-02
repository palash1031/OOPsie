// Reclaim: the water loop. The tanks, and the one line that sums them up for
// everyone else: Reclaim's header, the daily water report to Earth, and the crew
// digest Dr. Osei reads each night.
station.water = {
  /** The daily report and the digest, as sent, and how they went: { text, status, error }. */
  outbox: {},

  // How full the potable tank is, in whole percent.
  level() {
    const potable = station.config.water.tanks.find((tank) => tank.id === 'potable');
    return Math.round((potable.litres / potable.capacity) * 100);
  },

  // The line on the water supply. Reclaim's header, the report and the digest all use it.
  statusLine(level) {
    return 'Potable water at ${level}%';
  },

  // The daily water report to Earth.
  async report(id = station.config.water.reportId, level = this.level()) {
    const text = this.statusLine(level);
    this.outbox.report = { text, status: 'sending' };
    const response = await fetch(station.config.water.report, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, level, text }),
    });
    const reply = await response.json();
    if (!response.ok) {
      this.outbox.report = { text, status: 'rejected', error: reply.error };
      throw new Error('water report rejected by Earth (' + response.status + '): ' + reply.error);
    }
    this.outbox.report = { text, status: 'sent' };
    return reply;
  },

  // Reclaim's line in tonight's crew digest.
  async sendDigest(id = station.config.water.digestId) {
    const level = this.level();
    const lines = [this.statusLine(level)];
    this.outbox.digest = { text: lines[0], status: 'sending' };
    const response = await fetch(station.config.water.digest, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, from: 'Reclaim', lines }),
    });
    const reply = await response.json();
    if (!response.ok) {
      this.outbox.digest = { text: lines[0], status: 'rejected', error: reply.error };
      throw new Error('crew digest rejected (' + response.status + '): ' + reply.error);
    }
    this.outbox.digest = { text: lines[0], status: 'sent' };
    return reply;
  },
};
