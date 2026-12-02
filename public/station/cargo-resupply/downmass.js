// Downmass: what goes home when the ship leaves (samples, trash, broken kit).
// Earth won't load anything onto the ship before it has the list.
station.downmass = {
  /** Each list's standing with Earth, by id: 'sending', 'accepted' or 'rejected'. */
  state: {},
  /** Earth's status code for each rejected list. */
  codes: {},

  async submit(list) {
    this.state[list.id] = 'sending';
    station.ui.render();
    try {
      await station.cargo.send(station.config.cargo.downmass, list);
      this.state[list.id] = 'accepted';
    } catch (error) {
      this.state[list.id] = 'rejected';
      this.codes[list.id] = error.status;
      console.warn('stowage › downmass ' + error.message);
    }
    station.ui.render();
  },
};
