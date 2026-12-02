// Restocking: when the crew fills a bin, they scan its label, and Stowage tells
// Earth what went in, so logistics' map of the hold stays right.
station.restock = {
  /** Where the restock stands with Earth: 'sending', 'accepted' or 'rejected'. */
  state: null,
  /** Earth's status code if it turned the restock down. */
  code: null,

  async scan(code = station.config.cargo.restocked.code) {
    const { item, qty } = station.config.cargo.restocked;
    this.state = 'sending';
    station.ui.render();
    try {
      const response = await fetch(station.config.cargo.restock, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bin: station.cargo.parseBin(code), item, qty }),
      });
      const reply = await response.json();
      if (!response.ok) {
        throw Object.assign(new Error('restock rejected by Earth (' + response.status + '): ' + reply.error), { status: response.status });
      }
      this.state = 'accepted';
    } catch (error) {
      this.state = 'rejected';
      this.code = error.status;
      console.warn('stowage › ' + error.message);
    }
    station.ui.render();
  },
};
