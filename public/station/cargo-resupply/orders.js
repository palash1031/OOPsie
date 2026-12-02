// Resupply orders: what the crew needs on the next ship up. Stowage sends each
// one to Earth's logistics desk, and its card shows where it stands.
station.orders = {
  /** Each order's standing with Earth, by id: 'sending', 'accepted' or 'rejected'. */
  state: {},
  /** Earth's status code for each rejected order. */
  codes: {},

  async submit(order) {
    this.state[order.id] = 'sending';
    station.ui.render();
    try {
      await station.cargo.send(station.config.cargo.orders, order);
      this.state[order.id] = 'accepted';
    } catch (error) {
      this.state[order.id] = 'rejected';
      this.codes[order.id] = error.status;
      console.warn('stowage › resupply ' + error.message);
    }
    station.ui.render();
  },
};
