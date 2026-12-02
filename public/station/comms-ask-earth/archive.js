// The message archive: everything the station has sent or received, kept on
// Earth and searched there.
station.archive = {
  /** The crew's open search: { q, crew, state, results, status }. */
  search: null,

  // Searches the archive on Earth.
  async find(q) {
    const response = await fetch(station.comms.searchUrl(q));
    const reply = await response.json();
    if (!response.ok) {
      const error = new Error('archive search failed (' + response.status + '): ' + reply.error);
      error.status = response.status;
      throw error;
    }
    return reply.results;
  },

  async open(q, crew) {
    this.search = { q, crew, state: 'searching', results: [], status: null };
    station.ui.render();
    try {
      this.search.results = await this.find(q);
      this.search.state = 'found';
    } catch (error) {
      this.search.state = 'failed';
      this.search.status = error.status || 'no answer';
      console.warn('comms › ' + error.message);
    }
    station.ui.render();
  },
};
