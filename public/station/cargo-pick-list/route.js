// The route plan: the order the crew walks the hold to pick everything up, one
// stop per bin. Earth's logistics desk plans it from the bins Stowage sends.
station.route = {
  /** Where the plan stands with Earth: 'sending', 'accepted' or 'rejected'. */
  state: null,
  code: null,
  /** The stops Earth planned. */
  stops: [],

  async plan(picks) {
    this.state = 'sending';
    station.ui.render();
    try {
      const response = await fetch(station.config.cargo.route, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'RT-13', stops: picks.map((pick) => station.cargo.binOf(pick)) }),
      });
      const reply = await response.json();
      if (!response.ok) {
        throw Object.assign(new Error('route plan rejected by Earth (' + response.status + '): ' + reply.error), { status: response.status });
      }
      this.stops = reply.stops;
      this.state = 'accepted';
    } catch (error) {
      this.state = 'rejected';
      this.code = error.status;
      console.warn('stowage › ' + error.message);
    }
    station.ui.render();
  },
};
