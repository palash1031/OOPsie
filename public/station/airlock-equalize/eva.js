// EVA prep. Before anyone goes outside, Earth approves the EVA: Dockmaster tells it
// who is going, in which suit, and whether the airlock is equalized.
station.eva = {
  /** 'pending' until Earth answers, then 'approved', 'holding' or 'refused'. */
  state: 'pending',

  async prep(id = 'EVA-' + station.config.eva.crew) {
    const { crew, suit } = station.config.eva;
    const response = await fetch(station.config.eva.prep, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, crew, suit, pressure: station.dock.pressure, equalized: station.dock.equalized() }),
    });
    const reply = await response.json();
    if (!response.ok) {
      console.warn('dockmaster › EVA prep refused (' + response.status + '): ' + reply.error);
      this.state = 'refused';
      return false;
    }
    this.state = reply.approved ? 'approved' : 'holding';
    return reply.approved;
  },
};
