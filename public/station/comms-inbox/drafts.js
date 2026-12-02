// Drafts: the crew's unsent messages. Earth keeps a copy, so a station restart
// never loses one.
station.drafts = {
  saved: false,
  failed: false,
  attempts: 0,

  async sync() {
    this.attempts += 1;
    try {
      await station.comms.request('PUT', station.config.comms.drafts, { drafts: station.config.comms.unsent });
      this.saved = true;
    } catch (error) {
      this.failed = true;
      console.warn('drafts › sync failed: ' + error);
      const { firstMs, everyMs } = station.config.comms.retry;
      setTimeout(() => this.sync(), this.attempts === 1 ? firstMs : everyMs);
    }
    station.ui.render();
  },
};
