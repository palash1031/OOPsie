// Dockmaster: the airlock during an EVA. The hatch log goes to Earth, stamped with
// station time, and Dockmaster keeps the suit's telemetry flowing.
station.dock = {
  /** 'pending' until Earth answers, then 'synced' or 'rejected'. */
  hatchLog: 'pending',

  // Sends the hatch log to Earth.
  async logHatch() {
    const at = station.clock.now();
    const response = await fetch(station.config.dock.hatchLog, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Station-Time': new Date(at).toUTCString() },
      body: JSON.stringify({ at: new Date(at).toISOString(), events: station.config.dock.events }),
    });
    const reply = await response.json();
    if (!response.ok) {
      if (this.hatchLog !== 'rejected') console.warn('dockmaster › hatch log rejected (' + response.status + '): ' + reply.error);
      this.hatchLog = 'rejected';
      return false;
    }
    this.hatchLog = 'synced';
    return true;
  },

  // Every 6 s while the crew is outside: a suit reading, and the hatch log until Earth has it.
  async tick() {
    await Promise.all([station.eva.send(), this.hatchLog === 'synced' ? null : this.logHatch()]);
    station.ui.render();
  },
};
