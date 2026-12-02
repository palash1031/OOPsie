// Gridline: the station's power. Earth sends the grid's state with any active
// alerts. While there are alerts, Gridline locks manual control of the breakers,
// so nobody switches things around mid-fault, and it reports the grid to Earth
// as degraded. Without alerts, the engineer on watch has the breakers.
station.power = {
  /** Earth's last word on the grid: { battery, solarKw, at, alerts, breakers }. */
  state: null,
  /** The breakers, as Gridline last knew them: [{ id, closed }]. */
  breakers: [],
  /** The last grid report and Earth's answer: { grid, confirmed }. */
  status: null,

  // Reads the grid's state from Earth.
  async load() {
    const response = await fetch(station.config.power.state);
    if (!response.ok) {
      throw new Error('grid state unavailable (' + response.status + ')');
    }
    return response.json();
  },

  // Whether the grid has active alerts. The banner, the lockout and the report to Earth all ask this.
  hasAlerts(state) {
    return state.alerts ? true : false;
  },

  // Tells Earth how the grid stands: degraded while there are alerts, nominal otherwise.
  async report(id, state = this.state) {
    const grid = this.hasAlerts(state) ? 'degraded' : 'nominal';
    const response = await fetch(station.config.power.status, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, grid, alerts: state.alerts.length }),
    });
    const reply = await response.json();
    if (!response.ok) {
      console.warn('gridline › status report rejected by ground (' + response.status + '): ' + reply.error);
    }
    return { grid, confirmed: response.ok };
  },

  // Opens or closes a breaker by hand, through Earth.
  async toggle(id) {
    const breaker = this.breakers.find((b) => b.id === id);
    const response = await fetch(station.config.power.breakers + id + '/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ closed: !breaker.closed }),
    });
    if (!response.ok) {
      console.warn('gridline › breaker ' + id + ' would not switch (' + response.status + ')');
      return;
    }
    breaker.closed = (await response.json()).closed;
    station.ui.render();
  },

  // Reads the grid, then reports it to Earth.
  async sync() {
    this.state = await this.load();
    this.breakers = this.state.breakers.map((b) => ({ id: b.id, closed: b.closed }));
    station.ui.render();
    this.status = await this.report('status-1');
    station.ui.render();
  },
};
