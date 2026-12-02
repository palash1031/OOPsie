// Dockmaster: arrivals. Earth sends the arrivals board with each arrival's date;
// Dockmaster confirms each arrival with Earth, and preps its hatch two hours
// before it docks.
station.dock = {
  /** Earth's arrivals board: [{ id, vehicle, from, date, port, cargo }]. */
  arrivals: [],
  /** Arrival ids Earth has confirmed, and Earth's last error for each one it hasn't. */
  confirmed: {},
  errors: {},
  /** The hatch prep for the next arrival: { port, state: 'pending' | 'ready' | 'rejected', error }. */
  prep: null,

  // Earth's date ("2026-12-04") as the time the arrival docks. Every arrival docks at 09:30 UTC.
  parseArrival(s) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(Date.UTC(y, m, d, 9, 30));
  },

  // When the hatch prep starts: two hours before the arrival docks.
  prepAt(arrival) {
    return new Date(this.parseArrival(arrival.date).getTime() - station.config.dock.prepLeadHours * 3600000);
  },

  async load() {
    const response = await fetch(station.config.dock.arrivals);
    if (!response.ok) {
      throw new Error('arrivals board unavailable (' + response.status + ')');
    }
    this.arrivals = (await response.json()).arrivals;
  },

  // Confirms an arrival with Earth: its booking (Earth's id and date), and when the station expects it to dock.
  async confirm(id, date) {
    const at = this.parseArrival(date);
    const response = await fetch(station.config.dock.confirm, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, date, at: at.toISOString() }),
    });
    const reply = await response.json();
    if (!response.ok) {
      this.errors[id] = reply.error;
      console.warn('dockmaster › arrival confirmation rejected (' + response.status + '): ' + reply.error);
      return false;
    }
    this.confirmed[id] = true;
    delete this.errors[id];
    return true;
  },

  // Asks Earth to prep the hatch for an arrival, two hours before it docks.
  async prepHatch(arrival) {
    const at = this.prepAt(arrival);
    this.prep = { port: arrival.port, state: 'pending', error: null };
    const response = await fetch(station.config.dock.prep, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: arrival.id, vehicle: arrival.vehicle, port: arrival.port, at: at.toISOString() }),
    });
    const reply = await response.json();
    if (!response.ok) {
      this.prep = { port: arrival.port, state: 'rejected', error: reply.error };
      console.warn('dockmaster › hatch prep rejected (' + response.status + '): ' + reply.error);
      return;
    }
    this.prep = { port: arrival.port, state: 'ready', error: null };
  },

  // At boot: the board from Earth, then the next arrival is confirmed and its hatch prepped.
  async sync() {
    try {
      await this.load();
    } catch (error) {
      console.warn('dockmaster › ' + error.message);
      return;
    }
    station.ui.render();
    const next = this.arrivals[0];
    if (!next) return;
    await this.confirm(next.id, next.date);
    station.ui.render();
    await this.prepHatch(next);
    station.ui.render();
  },
};
