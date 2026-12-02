// Helm: the station's fuel and burns. Earth keeps the fuel books and sends them
// down. Helm plans the next burn against the fuel on board, and sends Mission
// Control the day's fuel report.
station.helm = {
  /** The fuel numbers, as Earth last sent them. */
  fuel: null,
  /** Earth's clock when it sent them. Helm shows station time from data, never from the PC's clock. */
  stationTime: null,
  /** Burn ids whose plan Earth accepted. */
  planned: {},
  /** Whether Mission Control has today's fuel report. */
  reported: false,
  /** Why Earth turned down the burn plan, or the fuel report. */
  planError: null,
  reportError: null,

  // Reads the fuel books from Earth: what's in reserve, and what the last transfer added.
  async loadFuel(url = station.config.nav.fuel) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('fuel numbers unavailable (' + response.status + ')');
    }
    const data = await response.json();
    return { asOf: new Date(data.asOf), reserve: data.reserve, transfer: data.transfer };
  },

  // Fuel on board, in kg: the reserve plus the last transfer.
  totalFuel(data) {
    return data.reserve + data.transfer;
  },

  // Plans a burn against the fuel on board. Earth checks the plan before it goes on the schedule.
  async planBurn(id, data) {
    const burn = station.config.nav.burn;
    const response = await fetch(station.config.nav.plan, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, dv: burn.dv, fuel: this.totalFuel(data) }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('burn plan ' + id + ' rejected (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  // The day's fuel report to Mission Control.
  async reportFuel(data) {
    const response = await fetch(station.config.nav.report, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ day: data.asOf.toISOString().slice(0, 10), total: this.totalFuel(data) }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('fuel report rejected (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  /** Done once the burn is planned and today's report is in. */
  settled() {
    return !!this.planned[station.config.nav.burn.id] && this.reported;
  },

  // Reads the fuel books once, then plans the burn and sends the report, whichever isn't done yet.
  async sync() {
    if (!this.fuel) {
      try {
        this.fuel = await this.loadFuel();
        this.stationTime = this.fuel.asOf;
      } catch (error) {
        console.warn('helm › ' + error.message);
      }
      station.ui.render();
    }
    if (!this.fuel) return;
    const burn = station.config.nav.burn;
    if (!this.planned[burn.id]) {
      try {
        await this.planBurn(burn.id, this.fuel);
        this.planned[burn.id] = true;
        this.planError = null;
      } catch (error) {
        this.planError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    if (!this.reported) {
      try {
        await this.reportFuel(this.fuel);
        this.reported = true;
        this.reportError = null;
      } catch (error) {
        this.reportError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    station.ui.render();
  },
};
