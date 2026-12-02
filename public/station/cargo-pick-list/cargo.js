// Stowage: the cargo hold. Earth sends today's pick list, what the crew needs
// taken out of the hold, and Stowage finds the bin for each pick so the route
// through the hold can be planned.
station.cargo = {
  /** Today's picks, as Earth sent them. */
  picks: [],
  /** What Earth said about each pick's bin, by its place in the list: { found, bin, asked }. */
  found: [],

  // Reads today's pick list from Earth.
  async loadPicks(url = station.config.cargo.picks) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('pick list unavailable (' + response.status + ')');
    }
    const reply = await response.json();
    return reply.picks;
  },

  // A pick's bin, by the field name in logistics' API docs.
  binOf(pick) {
    return pick.binId;
  },

  // Asks Earth about a pick's bin. `ref` is a reference for the lookup, if the caller has one.
  async lookupPick(pick, ref) {
    const id = this.binOf(pick);
    const response = await fetch(station.config.cargo.bins + '/' + id + (ref ? '?ref=' + encodeURIComponent(ref) : ''));
    const reply = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error('bin lookup failed (' + response.status + '): ' + reply.error), { asked: id });
    }
    return reply;
  },

  // Reads the pick list, finds each pick's bin, and plans the route through the hold.
  async sync() {
    try {
      this.picks = await this.loadPicks();
    } catch (error) {
      console.warn('stowage › ' + error.message);
    }
    this.found = this.picks.map(() => null);
    station.ui.render();
    station.route.plan(this.picks);
    await Promise.all(
      this.picks.map(async (pick, i) => {
        try {
          const bin = await this.lookupPick(pick);
          this.found[i] = { found: true, bin };
        } catch (error) {
          this.found[i] = { found: false, asked: error.asked };
          console.warn('stowage › pick ' + pick.item + ': ' + error.message);
        }
        station.ui.render();
      }),
    );
  },
};
