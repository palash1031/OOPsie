// Dockmaster: the airlock. The hatch interlock keeps the outer hatch shut until
// the airlock is at cabin pressure, so nobody opens it onto a pressure difference.
station.dock = {
  /** The airlock's pressure in kPa, from Earth's last reading. */
  pressure: 0,
  /** The cabin's, for the gauge. */
  cabin: 0,
  /** The outer hatch: 'pending' until the interlock decides, then 'locked' or 'open'. */
  hatch: 'pending',

  // The interlock's test: the airlock is at cabin pressure.
  equalized: () => this.pressure >= 101,

  async readPressure() {
    const response = await fetch(station.config.dock.pressure);
    if (!response.ok) {
      throw new Error('pressure reading unavailable (' + response.status + ')');
    }
    const reading = await response.json();
    this.pressure = reading.airlock;
    this.cabin = reading.cabin;
  },

  // Opens the outer hatch through Earth's hatch controller, if the interlock allows it.
  async openHatch() {
    if (!this.equalized()) {
      console.warn('dockmaster › interlock: pressure not equalized (' + this.pressure + ' kPa)');
      this.hatch = 'locked';
      return false;
    }
    const response = await fetch(station.config.dock.hatch, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hatch: 'outer', action: 'open', pressure: this.pressure }),
    });
    if (!response.ok) {
      const reply = await response.json();
      console.warn('dockmaster › hatch controller refused (' + response.status + '): ' + reply.error);
      this.hatch = 'locked';
      return false;
    }
    this.hatch = 'open';
    return true;
  },

  // At boot: the pressure from Earth, then the outer hatch for the EVA, then the EVA prep.
  async sync() {
    try {
      await this.readPressure();
    } catch (error) {
      console.warn('dockmaster › ' + error.message);
      return;
    }
    station.ui.render();
    await this.openHatch();
    station.ui.render();
    await station.eva.prep();
    station.ui.render();
  },
};
