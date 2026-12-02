// Stowage: the cargo hold, and the orders Earth's logistics desk is filling for
// the crew. Stowage reads Earth's open orders, tracks the ones the crew is
// watching, and confirms each delivery so that Earth can close the order.
station.cargo = {
  /** Earth's open orders, as Stowage read them. */
  orders: [],
  /** The watched orders: { order, tracking, confirmation }, filled in as Earth answers. */
  watched: [],

  // Reads Earth's open orders.
  async load(url = station.config.cargo.orders) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('open orders unavailable (' + response.status + ')');
    }
    const data = await response.json();
    return data.orders;
  },

  // The id Stowage uses for an order whenever it asks Earth about it.
  trackingId(order) {
    return order.id;
  },

  // Asks Earth where an order is.
  async track(order) {
    const id = this.trackingId(order);
    const response = await fetch(station.config.cargo.orders + '/' + id);
    const reply = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error('tracking order ' + id + ' failed (' + response.status + '): ' + reply.error), { id, status: response.status });
    }
    return { id, ...reply };
  },

  // Confirms a delivery with Earth, so that logistics can close the order.
  async confirm(order) {
    const id = this.trackingId(order);
    const response = await fetch(station.config.cargo.orders + '/' + id + '/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ received: order.qty }),
    });
    const reply = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error('delivery confirmation for order ' + id + ' failed (' + response.status + '): ' + reply.error), { status: response.status });
    }
    return reply;
  },

  // Reads Earth's open orders, then tracks and confirms each one the crew is watching.
  async sync() {
    try {
      this.orders = await this.load();
    } catch (error) {
      console.warn('stowage › ' + error.message);
    }
    const watch = station.config.cargo.watch;
    this.watched = this.orders
      .filter((order) => watch.includes(order.item.toLowerCase()))
      .map((order) => ({ order, tracking: null, confirmation: null }));
    station.ui.render();
    for (const entry of this.watched) {
      try {
        entry.tracking = { found: true, ...(await this.track(entry.order)) };
      } catch (error) {
        entry.tracking = { found: false, id: error.id, status: error.status };
        console.warn('stowage › ' + error.message);
      }
      station.ui.render();
      try {
        await this.confirm(entry.order);
        entry.confirmation = { ok: true };
      } catch (error) {
        entry.confirmation = { ok: false, status: error.status };
        console.warn('stowage › ' + error.message);
      }
      station.ui.render();
    }
  },
};
