// Sickbay: the crew's health. Dr. Osei keeps a watchlist of crew to keep an eye
// on. Sickbay reads each one's latest vitals from Earth's medical feed, and
// files the daily report with the flight surgeon.
station.med = {
  /** The latest reading for each crew member on the watchlist, by crew id: null when Earth had none. */
  vitals: {},
  /** The daily report: null until Earth answers, then { filed, status }. */
  report: null,

  // The crew on Dr. Osei's watchlist, as crew ids.
  watchlist() {
    const raw = localStorage.getItem('sickbay.watchlist') || '';
    return raw.split(',').filter(Boolean);
  },

  // One crew member's latest vitals, from Earth's medical feed.
  async loadVitals(id) {
    const response = await fetch(station.config.med.vitals + '/' + encodeURIComponent(id));
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('no vitals from Earth (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  // Reads the vitals of everyone on the watchlist, and redraws each card as its reading arrives.
  async refresh() {
    const watched = this.watchlist();
    await Promise.all(
      watched.map(async (id) => {
        try {
          this.vitals[id] = await this.loadVitals(id);
        } catch (error) {
          this.vitals[id] = null;
          console.warn('sickbay › ' + error.message);
        }
        station.ui.render();
      }),
    );
  },

  // Files the daily medical report with the flight surgeon: who Sickbay is watching today.
  async dailyReport() {
    const crew = this.watchlist();
    const response = await fetch(station.config.med.report, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crew }),
    });
    const reply = await response.json();
    this.report = { filed: response.ok, status: response.status };
    if (!response.ok) {
      throw new Error('daily report rejected (' + response.status + '): ' + reply.error);
    }
    return reply;
  },
};
