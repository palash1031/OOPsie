// Comms: the station's only line to Earth.
// Messages wait in the outbox until the ground station acknowledges them.
station.comms = {
  outbox: [],
  lastStatus: null,

  queue(message) {
    this.outbox.push({ ...message, state: 'sending', retries: 0 });
  },

  serialize(message) {
    const encoding = station.config.comms.encoding;
    return encoding === 'json' ? JSON.stringify(message) : String(message);
  },

  buildHeaders() {
    const encoding = station.config.comms.encoding;
    return { 'Content-Type': encoding === 'json' ? 'application/json' : 'text/plain' };
  },

  async send(message) {
    const response = await fetch(station.config.comms.endpoint, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: this.serialize({ id: message.id, from: message.from, text: message.text }),
    });
    this.lastStatus = response.status;
    if (!response.ok) {
      throw new Error('uplink rejected by ground (' + response.status + ')');
    }
    return response.json();
  },

  async flush() {
    for (const message of this.outbox) {
      if (message.state !== 'sending') continue;
      try {
        await this.send(message);
        message.state = 'delivered';
        message.deliveredAt = new Date().toTimeString().slice(0, 5);
      } catch (error) {
        message.retries += 1;
        console.warn('comms › ' + error.message + '. Retry ' + message.retries + ' of ' + station.config.comms.retries);
      }
    }
    station.ui.render();
  },
};
