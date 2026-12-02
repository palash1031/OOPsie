// Comms: the station's line to Earth. Every message carries an Idempotency-Key,
// so if Ground Link sends one again (a retry after a lost reply), Earth knows
// it's the same message and doesn't deliver it twice.
station.comms = {
  outbox: [],
  /** Made when Ground Link loaded. */
  key: 'gl-' + Date.now(),

  queue(message) {
    // Each message gets its own key, once, so every retry of it carries the same one.
    this.outbox.push({ ...message, key: 'gl-' + crypto.randomUUID(), state: 'queued', tries: 0 });
  },

  async send(message) {
    const response = await fetch(station.config.comms.messages, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': this.key },
      body: JSON.stringify({ id: message.id, from: message.from, text: message.text }),
    });
    if (!response.ok) {
      const reply = await response.json();
      const error = new Error('message ' + message.id + ' rejected by ground (' + response.status + '): ' + reply.error);
      error.status = response.status;
      throw error;
    }
    return response.json();
  },

  // Sends every message that isn't delivered yet, and keeps retrying what Earth turned down.
  async flush() {
    for (const message of this.outbox) {
      if (message.state === 'delivered' || message.state === 'sending') continue;
      if (message.tries > station.config.comms.retries) continue;
      message.state = 'sending';
      message.tries += 1;
      try {
        await this.send(message);
        message.state = 'delivered';
      } catch (error) {
        message.state = 'rejected';
        message.status = error.status || 0;
        console.warn('comms › ' + error.message);
      }
    }
    station.ui.render();
  },
};
