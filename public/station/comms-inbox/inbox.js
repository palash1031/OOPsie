// The inbox: messages from Earth. Ground Link shows them, tells Earth they've
// been read with a receipt for each, then asks Earth for anything newer.
station.inbox = {
  messages: [],
  attempts: 0,
  /** The newest message Earth has been asked about, once the inbox is read. */
  syncedSince: null,

  // Reads messages from Earth: all of them, or only the ones after `since`.
  async load(since) {
    const url = station.config.comms.inbox + (since ? '?since=' + encodeURIComponent(since) : '');
    const reply = await station.comms.request('GET', url);
    return reply.messages;
  },

  // Tells Earth the crew has read a message.
  async markRead(message) {
    await station.comms.request('POST', station.config.comms.receipts, { id: message.id });
    message.read = true;
  },

  // Sends a receipt for every message that hasn't had one yet, and tries again until they all have.
  async readAll() {
    this.attempts += 1;
    for (const message of this.messages) {
      if (message.read) continue;
      try {
        await this.markRead(message);
      } catch (error) {
        message.failed = true;
        console.warn('inbox › receipt for ' + message.id + ' failed: ' + error);
      }
    }
    station.ui.render();
    if (this.messages.some((message) => !message.read)) {
      const { firstMs, everyMs } = station.config.comms.retry;
      setTimeout(() => this.readAll(), this.attempts === 1 ? firstMs : everyMs);
      return;
    }
    // Everything's read: ask Earth for anything newer than the newest message.
    const newest = this.messages[this.messages.length - 1];
    try {
      const newer = await this.load(newest.id);
      this.syncedSince = newest.id;
      if (newer.length) {
        this.messages.push(...newer);
        this.readAll();
      }
    } catch (error) {
      console.warn('inbox › sync failed: ' + error);
    }
    station.ui.render();
  },

  async open() {
    try {
      this.messages = await this.load();
    } catch (error) {
      console.warn('inbox › ' + error);
    }
    station.ui.render();
  },
};
