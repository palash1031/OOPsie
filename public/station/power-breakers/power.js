// Gridline: the station's power. Before every eclipse, the backup breakers have to
// be closed, so the station has a second feed while it runs on battery. Gridline
// asks Earth how each breaker stands (Earth reads them all), closes any that are
// open, then asks Earth to confirm the station is ready for the dark.
station.power = {
  /** Earth's last word on the grid: { battery, solarKw, at, eclipse: { id, starts } }. */
  grid: null,
  /** Earth's last reading of each breaker: { id, closed, feed, amps }. */
  readings: {},
  /** What Gridline did with each breaker on the eclipse list: 'already closed' or 'closed'. */
  prepared: {},
  /** Earth's answer on eclipse readiness: 'pending', 'confirmed' or 'rejected'. */
  ready: 'pending',

  // Reads the grid's state from Earth.
  async load() {
    const response = await fetch(station.config.power.state);
    if (!response.ok) {
      throw new Error('grid state unavailable (' + response.status + ')');
    }
    this.grid = await response.json();
    station.ui.render();
  },

  // Asks Earth whether a breaker is closed. Earth reads the breaker itself.
  async breakerClosed(id) {
    const response = await fetch(station.config.power.breakers + id);
    if (!response.ok) {
      throw new Error('no reading for breaker ' + id + ' (' + response.status + ')');
    }
    this.readings[id] = await response.json();
    station.ui.render();
    return this.readings[id].closed;
  },

  // Closes a breaker, through Earth.
  async close(id) {
    const response = await fetch(station.config.power.breakers + id + '/close', { method: 'POST' });
    if (!response.ok) {
      throw new Error('breaker ' + id + ' would not close (' + response.status + ')');
    }
    this.readings[id] = await response.json();
    station.ui.render();
    return 'closed';
  },

  // Closes a breaker, unless it's closed already: no need to cycle one that's carrying a feed.
  ensureClosed(id) {
    if (this.breakerClosed(id)) return 'already closed';
    return this.close(id);
  },

  // Gets the station ready for the next eclipse: every breaker on the eclipse list closed, then Earth's say-so.
  async prepEclipse() {
    for (const id of station.config.power.eclipseBreakers) {
      this.prepared[id] = await this.ensureClosed(id);
    }
    station.ui.render();
    const response = await fetch(station.config.power.ready, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: this.grid.eclipse.id, breakers: station.config.power.eclipseBreakers }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.ready = 'rejected';
      station.ui.render();
      console.warn('gridline › eclipse readiness rejected by ground (' + response.status + '): ' + reply.error);
      return;
    }
    this.ready = 'confirmed';
    station.ui.render();
  },
};
