// Pick lists: what each crew member asked to have taken out of the hold, and
// which bin each thing is in. Earth's inventory service keeps them.
station.picks = {
  /** The open pick lists, as Stowage read them: { id, for, lines: [{ item, qty, bin }] }. */
  lists: [],
  /** 'loading', 'loaded' or 'failed'. */
  state: 'loading',
  code: null,

  async load() {
    try {
      const response = await fetch(station.config.cargo.inventoryApi + '/picks');
      const reply = await response.json();
      if (!response.ok) {
        throw Object.assign(new Error('pick lists unavailable (' + response.status + '): ' + reply.error), { status: response.status });
      }
      this.lists = reply.picks;
      this.state = 'loaded';
    } catch (error) {
      this.state = 'failed';
      this.code = error.status;
      console.warn('stowage › ' + error.message);
    }
    station.ui.render();
  },
};
