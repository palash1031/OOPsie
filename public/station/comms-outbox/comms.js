// Comms: the station's line to Earth, in deep-space packet mode. Everything
// Ground Link sends (the crew's messages, their status line, telemetry) is
// packed as base64 and posted to Earth as a packet.
station.comms = {
  outbox: [],
  /** The crew status line, once Ground Link has tried to send it. */
  status: null,
  /** The last telemetry line, once Ground Link has tried to send it. */
  telemetry: null,

  queue(message) {
    this.outbox.push({ ...message, state: 'queued' });
  },

  // A string's UTF-8 bytes, one character per byte: text btoa() can take.
  utf8(text) {
    return Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join('');
  },

  // Packs a message's text for the deep-space link.
  pack(text) {
    return btoa(text);
  },

  // Packs a telemetry line. Sensor names like CO₂ go past Latin-1, so telemetry goes as UTF-8.
  packTelemetry(text) {
    return btoa(this.utf8(text));
  },

  // Posts one packet to Earth.
  async post(packet) {
    const response = await fetch(station.config.comms.packets, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(packet),
    });
    if (!response.ok) {
      const reply = await response.json();
      throw new Error('packet ' + packet.id + ' rejected by ground (' + response.status + '): ' + reply.error);
    }
    return response.json();
  },

  // Sends every queued message: packs it, then posts it to Earth.
  async flush() {
    for (const message of this.outbox) {
      if (message.state !== 'queued') continue;
      let data;
      try {
        data = this.pack(message.text);
      } catch (error) {
        message.state = 'unencodable';
        console.warn('comms › encoding failed for ' + message.id + ': ' + error.message);
        continue;
      }
      message.state = 'sending';
      try {
        await this.post({ id: message.id, type: 'message', from: message.from, data });
        message.state = 'delivered';
      } catch (error) {
        message.state = 'rejected';
        console.warn('comms › ' + error.message);
      }
    }
    station.ui.render();
  },

  // The crew status line Mission Control shows beside the roster.
  async setStatus(crew, text) {
    this.status = { crew, text, sent: false };
    try {
      await this.post({ id: 'status-' + crew.toLowerCase(), type: 'status', from: crew, data: this.pack(text) });
      this.status.sent = true;
    } catch (error) {
      console.warn('comms › status line not sent: ' + error.message);
    }
    station.ui.render();
  },

  // Life-support readings, beamed to Earth on the same link.
  async sendTelemetry(reading) {
    const text = 'O₂ ' + reading.o2 + '%, CO₂ ' + reading.co2 + '%';
    this.telemetry = { text, sent: false };
    try {
      await this.post({ id: reading.id, type: 'telemetry', from: 'Life Support', data: this.packTelemetry(text) });
      this.telemetry.sent = true;
    } catch (error) {
      console.warn('comms › telemetry not sent: ' + error.message);
    }
    station.ui.render();
  },
};
