// Comms: the station's line to Earth. Earth measures the signal for Ground
// Link's meter, and takes the outbox over the uplink. Earth rate-limits Ground
// Link, and says how long to wait (Retry-After); Ground Link waits that long.
station.comms = {
  outbox: [],
  /** Earth's last signal reading: { band, dbm, lock }. */
  reading: null,
  /** Whether Earth turned down the last signal poll. */
  limited: false,
  polling: false,
  /** Earth asked Ground Link not to poll before this (Retry-After). */
  waitUntil: 0,
  flushing: false,
  retry: null,

  queue(message) {
    this.outbox.push({ ...message, state: 'queued', retryAt: 0, retryIn: 0 });
  },

  // Tunes Earth's signal meter to the crew's band.
  async tune() {
    try {
      const response = await fetch(station.config.comms.band, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ band: station.config.comms.bandName }),
      });
      if (!response.ok) throw new Error('tuning refused by ground (' + response.status + ')');
    } catch (error) {
      console.warn('comms › ' + error.message);
    }
  },

  // One reading from Earth's signal meter. Skipped while one is on its way, or while Earth asked us to wait.
  async poll() {
    if (this.polling || Date.now() < this.waitUntil) return;
    this.polling = true;
    try {
      const response = await fetch(station.config.comms.signal);
      if (response.status === 429) {
        this.limited = true;
        this.waitUntil = Date.now() + Number(response.headers.get('Retry-After') || 5) * 1000;
      } else if (response.ok) {
        this.reading = await response.json();
        this.limited = false;
      }
    } catch (error) {
      console.warn('comms › signal poll failed: ' + error.message);
    } finally {
      this.polling = false;
    }
    station.ui.render();
    // The outbox goes out as soon as the meter has a lock.
    if (this.reading && !this.limited) this.flush();
  },

  async send(message) {
    const response = await fetch(station.config.comms.uplink, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: message.id, from: message.from, text: message.text }),
    });
    if (!response.ok) {
      const error = new Error('uplink rejected by ground (' + response.status + ')');
      error.status = response.status;
      error.retryAfter = Number(response.headers.get('Retry-After')) || 5;
      throw error;
    }
    return response.json();
  },

  // Sends the outbox in order. When Earth says wait, everything waits, and tries again when Earth said to.
  async flush() {
    if (this.flushing) return;
    this.flushing = true;
    for (const message of this.outbox) {
      if (message.state === 'delivered') continue;
      if (Date.now() < message.retryAt) break;
      message.state = 'sending';
      try {
        await this.send(message);
        message.state = 'delivered';
      } catch (error) {
        message.state = 'throttled';
        message.status = error.status || 0;
        message.retryIn = error.retryAfter || 5;
        message.retryAt = Date.now() + message.retryIn * 1000;
        clearTimeout(this.retry);
        this.retry = setTimeout(() => this.flush(), message.retryIn * 1000);
        break;
      }
    }
    this.flushing = false;
    station.ui.render();
  },
};
