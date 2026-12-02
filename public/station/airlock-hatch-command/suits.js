// EVA suits. Earth tracks each suit's status, so Mission Control knows who is
// suited up and where. Dockmaster sends each change through station.dock.update.
station.suits = {
  /** What Earth has heard about each suit: { 'EMU-2': { status, updated } }. */
  reported: {},

  /** Who has a suit, from airlock.suits. */
  owner(id) {
    const suit = station.config.suits.assigned.find((s) => s.id === id);
    return suit ? suit.owner : null;
  },

  async setStatus(id, status) {
    this.reported[id] = { status, updated: false };
    try {
      await station.dock.update(station.config.suits.endpoint + '/' + id, { status, crew: this.owner(id) });
      this.reported[id].updated = true;
    } catch (error) {
      console.warn('dockmaster › ' + id + ' status update refused (' + error.status + '): ' + error.message);
    }
  },
};
