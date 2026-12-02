// Stowage: the cargo hold. Earth keeps the inventory, every item and the bin
// it's in, and Stowage reads it at boot. When the crew takes something out or
// counts a bin again, Stowage sends Earth the new stock.
station.cargo = {
  /** Earth's inventory, as Stowage read it: { item, count, bin }. */
  items: [],
  /** 'loading', 'loaded' or 'failed'. */
  state: 'loading',
  /** Earth's status code if the inventory didn't load. */
  code: null,

  // Reads the inventory from Earth.
  async loadItems() {
    const response = await fetch(station.config.cargo.inventoryApi + '/items');
    const reply = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error('inventory unavailable (' + response.status + '): ' + reply.error), { status: response.status });
    }
    return reply.items;
  },

  // Tells Earth a bin's new count, after the crew takes something out or counts again.
  async updateStock(update) {
    const response = await fetch(station.config.cargo.inventoryApi + '/stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update),
    });
    const reply = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error('stock update rejected (' + response.status + '): ' + reply.error), { status: response.status });
    }
    return reply;
  },

  // Reads the inventory, and keeps it for the screen.
  async sync() {
    try {
      this.items = await this.loadItems();
      this.state = 'loaded';
    } catch (error) {
      this.state = 'failed';
      this.code = error.status;
      console.warn('stowage › ' + error.message);
    }
    station.ui.render();
  },
};
