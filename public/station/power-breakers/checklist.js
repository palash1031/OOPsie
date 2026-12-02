// The night checklist. Before the crew sleeps, every breaker is checked, and any
// that's open gets closed, so nobody wakes up to a dark module.
station.checklist = {
  /** The last run: what Gridline did with each breaker. Null until it's run tonight. */
  results: null,

  async verify() {
    const results = {};
    for (const id of station.config.power.allBreakers) {
      results[id] = await station.power.ensureClosed(id);
    }
    this.results = results;
    station.ui.render();
    return results;
  },
};
