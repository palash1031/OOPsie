// Helm: where the station is. Earth sends the nav sensors' status as one number,
// a bit per sensor. Helm won't plot a course without a GPS lock, and it tells
// Earth what its sensors see, so Mission Control can check the two agree.
station.helm = {
  /** The bits in Earth's status word. */
  GPS: 4,
  STARS: 2,

  /** Earth's status word for the nav sensors, and what each bit means. */
  status: null,
  bits: {},
  /** Earth's clock when it sent the status. Helm shows station time from data, never from the PC's clock. */
  stationTime: null,
  plotted: false,
  reported: false,
  /** Why the plot didn't happen, or why Earth turned down the health report. */
  plotError: null,
  healthError: null,

  // Whether a flag's bit is set in a status word.
  hasFlag(status, flag) {
    return status & flag === flag;
  },

  // Reads the nav sensors' status from Earth.
  async loadStatus() {
    const response = await fetch(station.config.nav.status);
    if (!response.ok) {
      throw new Error('nav status unavailable (' + response.status + ')');
    }
    const data = await response.json();
    return { asOf: new Date(data.asOf), status: data.status, bits: data.bits };
  },

  // Plots the next leg with Earth. Helm refuses to plot without a GPS lock.
  async plotCourse(status) {
    const leg = station.config.nav.leg;
    if (!this.hasFlag(status, this.GPS)) {
      throw new Error('no GPS lock (status ' + status + '), refusing to plot');
    }
    const response = await fetch(station.config.nav.plot, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: leg.id, to: leg.to }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('plot rejected (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  // Tells Earth what Helm's sensors see in a status word.
  async reportHealth(id, status) {
    const response = await fetch(station.config.nav.health, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, gps: this.hasFlag(status, this.GPS), star: this.hasFlag(status, this.STARS) }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('health report rejected (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  /** Done once the leg is plotted and Earth has the health report. */
  settled() {
    return this.plotted && this.reported;
  },

  // Reads the status once, then plots and reports, whichever isn't done yet.
  async sync() {
    if (this.status === null) {
      try {
        const data = await this.loadStatus();
        this.status = data.status;
        this.bits = data.bits;
        this.stationTime = data.asOf;
      } catch (error) {
        console.warn('helm › ' + error.message);
      }
    }
    if (this.status === null) return;
    if (!this.plotted) {
      try {
        await this.plotCourse(this.status);
        this.plotted = true;
        this.plotError = null;
      } catch (error) {
        this.plotError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    if (!this.reported) {
      try {
        await this.reportHealth('NAV-HEALTH', this.status);
        this.reported = true;
        this.healthError = null;
      } catch (error) {
        this.healthError = error.message;
        console.warn('helm › ' + error.message);
      }
    }
    station.ui.render();
  },
};
