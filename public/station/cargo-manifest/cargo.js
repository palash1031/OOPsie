// Stowage: the cargo hold, and the manifests for the next ship. Earth's
// logistics desk takes each item first, then the manifest that lists them, and
// refuses a manifest that names an item it hasn't got yet.
station.cargo = {
  /** Where each item and manifest stands with Earth, by id: 'sending', 'sent' or 'rejected'. */
  state: {},
  /** Earth's answer to each rejected item or manifest. */
  errors: {},

  // Posts one item or manifest to Earth, and keeps its standing for the screen.
  async post(path, data) {
    this.state[data.id] = 'sending';
    station.ui.render();
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const reply = await response.json();
    this.state[data.id] = response.ok ? 'sent' : 'rejected';
    this.errors[data.id] = response.ok ? null : reply.error;
    station.ui.render();
    if (!response.ok) {
      throw Object.assign(new Error(data.id + ' rejected by Earth (' + response.status + '): ' + reply.error), { status: response.status });
    }
    return reply;
  },

  // Sends each item to Earth, then the manifest that lists them.
  async submitAll(items, manifest) {
    items.forEach(async (item) => {
      await this.post('/api/cargo/items', item);
    });
    await this.post('/api/cargo/manifests', manifest);
  },

  // The resupply manifest, M-7: what comes up on the next ship, the Christmas parcel included.
  async submitResupply() {
    const { items, manifest } = station.config.cargo.resupply;
    try {
      await this.submitAll(items, manifest);
    } catch (error) {
      console.warn('stowage › manifest ' + error.message);
    }
  },

  // The downmass manifest, D-3: what goes home when the ship leaves.
  async submitDownmass() {
    const { items, manifest } = station.config.cargo.downmass;
    try {
      await this.submitAll(items, manifest);
    } catch (error) {
      console.warn('stowage › manifest ' + error.message);
    }
  },
};
