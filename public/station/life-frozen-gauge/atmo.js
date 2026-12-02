// Atmo: life support. Fresh air readings come down from the sensors every few
// seconds. apply() merges each one into the station's state, and when that makes
// a new state, the gauges redraw and Earth's live view of the air catches up.
station.atmo = {
  /** The air as Atmo knows it: { id, o2, co2, at }. It starts from the last known reading. */
  state: null,
  /** Readings received this shift, and when the newest one was taken. */
  feed: { count: 0, at: null },
  /** The Commander's acknowledgement of the dial: 'sending', 'accepted' or 'rejected'. */
  ack: null,
  /** When the reading in Earth's live view was taken. */
  earthAt: null,

  // Merges a fresh reading into the state. If that makes a new state, the gauges and Earth's view catch up.
  apply(fresh) {
    const next = Object.assign(this.state, fresh);
    if (next !== this.state) {
      this.state = next;
      station.ui.render(next);
      this.notifyEarth(next);
    }
  },

  // Earth's live view of the station's air.
  async notifyEarth(state) {
    try {
      const response = await fetch(station.config.atmo.state, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: state.id, o2: state.o2, co2: state.co2, at: state.at }),
      });
      if (!response.ok) {
        const reply = await response.json();
        throw new Error('live view update rejected by ground (' + response.status + '): ' + reply.error);
      }
      this.earthAt = state.at;
    } catch (error) {
      console.warn('atmo › ' + error.message);
    }
    station.ui.renderStatus();
  },

  // Reads the air from the sensors, through Earth's relay.
  async read() {
    const response = await fetch(station.config.atmo.readings);
    if (!response.ok) {
      throw new Error('air readings unavailable (' + response.status + ')');
    }
    return response.json();
  },

  // The Commander acknowledges the O2 he sees on the dial. Earth checks it against the reading.
  async acknowledge() {
    const shown = station.ui.shown;
    this.ack = 'sending';
    const response = await fetch(station.config.atmo.ack, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ o2: shown.o2, at: shown.at }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.ack = 'rejected';
      throw new Error('acknowledgement rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.ack = 'accepted';
    return response.json();
  },

  // One poll: a fresh reading from the sensors, then the Commander's acknowledgement, until Earth takes it.
  async poll() {
    try {
      const fresh = await this.read();
      this.feed = { count: this.feed.count + 1, at: fresh.at };
      this.apply(fresh);
    } catch (error) {
      console.warn('atmo › ' + error.message);
    }
    if (this.ack !== 'accepted') {
      try {
        await this.acknowledge();
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    station.ui.renderStatus();
  },
};
