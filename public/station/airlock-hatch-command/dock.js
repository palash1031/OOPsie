// Dockmaster: the airlock's hatches. Earth's hatch controller holds their state;
// Dockmaster reads it, and sends each change as an update.
station.dock = {
  /** Earth's hatches: [{ id, side, open }]. */
  hatches: [],
  /** The last hatch command: { hatch, action, state: 'pending' | 'done' | 'refused', status }. */
  command: null,

  async loadHatches() {
    const response = await fetch(station.config.dock.hatches);
    if (!response.ok) {
      throw new Error('hatch controller unavailable (' + response.status + ')');
    }
    this.hatches = (await response.json()).hatches;
  },

  // Sends Earth an update: only the fields that change.
  async update(path, body) {
    const response = await fetch(path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const reply = await response.json();
    if (!response.ok) {
      const error = new Error(reply.error);
      error.status = response.status;
      throw error;
    }
    return reply;
  },

  async closeHatch(id) {
    this.command = { hatch: id, action: 'close', state: 'pending', status: null };
    try {
      await this.update(station.config.dock.hatches + '/' + id, { open: false });
      this.command.state = 'done';
      const hatch = this.hatches.find((h) => h.id === id);
      if (hatch) hatch.open = false;
    } catch (error) {
      this.command = { hatch: id, action: 'close', state: 'refused', status: error.status };
      console.warn('dockmaster › hatch ' + id + ' close refused (' + error.status + '): ' + error.message);
    }
  },

  // At boot: the hatches from Earth, then hatch B closes behind the crew, and their suits report in.
  async sync() {
    try {
      await this.loadHatches();
    } catch (error) {
      console.warn('dockmaster › ' + error.message);
      return;
    }
    station.ui.render();
    await Promise.all([this.closeHatch('B'), station.suits.setStatus('EMU-2', 'in the airlock')]);
    station.ui.render();
  },
};
