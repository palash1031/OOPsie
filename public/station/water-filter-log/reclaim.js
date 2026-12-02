// Reclaim: the water loop. The tanks, the filters, and the log of every filter
// change, which Earth keeps a copy of to plan the next one.
station.water = {
  /** Filter changes logged this shift, on top of the stored log. */
  added: [],
  /** The next filter change Earth has planned: { filter, due }. */
  next: null,
  acknowledged: false,
  synced: false,

  // The filter log: every filter change so far, oldest first.
  loadLog() {
    return JSON.parse(localStorage.getItem('water.filterLog') || '[]');
  },

  entries() {
    return [...this.loadLog(), ...this.added];
  },

  // Sends the whole log to Earth, which keeps its own copy for the maintenance plan.
  async syncLog() {
    const entries = this.entries();
    const response = await fetch(station.config.water.filters, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'log-' + entries.length, entries }),
    });
    if (!response.ok) {
      throw new Error('filter log sync rejected (' + response.status + ')');
    }
    this.synced = true;
    return response.json();
  },

  async logChange(change) {
    this.added.push(change);
    station.ui.render();
    return this.syncLog();
  },

  // Asks Earth for the next filter change, then confirms it.
  async planNext() {
    const response = await fetch(station.config.water.next);
    if (!response.ok) {
      throw new Error('no filter plan from Earth (' + response.status + ')');
    }
    this.next = await response.json();
    const confirm = await fetch(station.config.water.schedule, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filter: this.next.filter, due: this.next.due }),
    });
    this.acknowledged = confirm.ok;
  },
};
