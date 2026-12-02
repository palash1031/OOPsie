// Mission Control's calendar. Helm shares each burn's window with Earth, so the
// ground antennas stay pointed at the station while the engines fire.
station.calendar = {
  /** Burn ids whose window Mission Control has on its calendar. */
  shared: {},

  async shareWindow(burn) {
    const response = await fetch(station.config.nav.windows, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: burn.id, opens: burn.at.toISOString(), minutes: station.config.nav.windowMinutes }),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('calendar rejected the burn window (' + response.status + '): ' + reply.error);
    }
    this.shared[burn.id] = true;
    return response.json();
  },
};
