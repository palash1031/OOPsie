// Gridline: the station's power. Arrays A and B, the wings, turn to face the Sun.
// Gridline points them at the angle Earth sends, reports where they point, and
// sends Earth a new charge plan for the battery whenever the output changes.
station.power = {
  /** The battery's charge, in percent. */
  battery: null,
  /** The tracking arrays: { id, angle, peakKw, offset, trackedAt }. */
  arrays: [],
  /** Where the Sun is, as Earth last said: { angle, at }. */
  sun: null,
  /** Earth's answer to the last charge plan: { id, fullBy }. */
  plan: null,
  /** The solar output, in kW, that the last charge plan counted on. */
  plannedKw: null,
  reports: 0,

  async get(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(url + ' unavailable (' + response.status + ')');
    }
    return response.json();
  },

  // Reads the grid and the Sun from Earth. The arrays stay where they were left until they track.
  async load() {
    const grid = await this.get(station.config.power.state);
    this.sun = await this.get(station.config.power.sun);
    this.battery = grid.battery;
    this.arrays = grid.arrays.map((array) => {
      const calibration = station.config.power.calibration[array.id];
      return { ...array, offset: calibration ? calibration.offset : 0, trackedAt: null };
    });
    station.ui.render();
  },

  // What an array makes, from how far it's turned away from the Sun.
  output(array) {
    const off = ((array.angle - this.sun.angle) * Math.PI) / 180;
    return Math.max(0, array.peakKw * Math.cos(off));
  },

  solarKw() {
    return this.arrays.reduce((sum, array) => sum + this.output(array), 0);
  },

  // Turns both arrays to face the Sun, then reports to Earth. Toll's Track now button and the schedule both call it.
  track(source = 'schedule') {
    const sun = this.sun;
    this.arrays.forEach((array) => {
      array.angle = (sun.angle + array.offset + 360) % 360;
      array.trackedAt = sun.at;
    });
    station.ui.render();
    return this.report(source).catch((error) => console.warn('gridline › ' + error.message));
  },

  // Tells Earth where the arrays point. When the output changes, so does the battery's charge plan.
  async report(source) {
    this.reports += 1;
    const angles = Object.fromEntries(this.arrays.map((array) => [array.id, array.angle]));
    const response = await fetch(station.config.power.arrays, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'track-' + this.reports, source, angles, at: this.sun.at }),
    });
    if (!response.ok) {
      throw new Error('array report rejected by ground (' + response.status + ')');
    }
    const kw = Math.round(this.solarKw() * 10) / 10;
    if (kw !== this.plannedKw) await this.planCharge(source, kw);
  },

  // Sends Earth the battery's charge plan for this much solar power.
  async planCharge(source, kw) {
    const response = await fetch(station.config.power.chargePlan, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'charge-' + this.reports, source, solarKw: kw, battery: this.battery }),
    });
    if (!response.ok) {
      throw new Error('charge plan rejected by ground (' + response.status + ')');
    }
    this.plan = await response.json();
    this.plannedKw = kw;
    station.ui.render();
  },

  // Runs fn soon after boot, then on a steady beat.
  schedule(fn) {
    setTimeout(fn, station.config.power.firstTrackMs);
    setInterval(fn, station.config.power.trackEveryMs);
  },

  // Keeps the arrays on the Sun for as long as the station runs.
  start() {
    this.schedule(this.track);
  },
};
