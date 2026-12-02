// Dr. Osei's EVA hydration plan. Before a spacewalk, everyone going out gets
// their suit's drink bag filled from what's left of their ration, and the flight
// surgeon on Earth signs the plan off.
station.hydration = {
  /** The plan as sent: one line per crew member going out. */
  lines: [],
  /** 'pending' until Earth answers, then 'approved' or 'rejected'. */
  status: 'pending',
  error: null,

  // What each drink bag gets: all it needs, if that fits in the crew member's ration.
  plan() {
    const { eva, rations } = station.config.water;
    return eva.crew.map(({ crew, ml }) => ({
      crew,
      needs: ml,
      ml: station.water.withinRation(station.water.used(crew), ml, rations[crew]) ? ml : 0,
    }));
  },

  // Sends the plan to the flight surgeon.
  async submit() {
    this.lines = this.plan();
    const response = await fetch(station.config.water.hydration, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: station.config.water.eva.id, plan: this.lines }),
    });
    const reply = await response.json();
    if (!response.ok) {
      this.status = 'rejected';
      this.error = reply.error;
      throw new Error('EVA hydration plan rejected by Earth (' + response.status + '): ' + reply.error);
    }
    this.status = 'approved';
    return reply;
  },
};
