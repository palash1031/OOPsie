// Dockmaster: the airlock, the EVA suits and the docking ports. The hatch stays
// locked down until Earth's pressure check passes; while it's locked, the
// lockdown covers the hatch controls and the suit checkout.
station.dock = {
  locked: true,
  /** Earth's last pressure check: { ok, at }. */
  pressure: null,
  cycles: 0,
  lastCycle: null,
  /** Suit ids checked out this shift, beyond the ones in airlock.suits. */
  issued: [],

  async checkPressure() {
    const response = await fetch(station.config.dock.pressure);
    if (!response.ok) {
      throw new Error('pressure check unavailable (' + response.status + ')');
    }
    this.pressure = await response.json();
    this.setLocked(!this.pressure.ok);
  },

  setLocked(locked) {
    this.locked = locked;
    station.ui.render();
  },

  /** The suits in the locker, with who has each one. */
  suits() {
    const taken = [...station.config.dock.checkedOut, ...this.issued];
    return station.config.dock.locker.map((id) => ({ id, owner: (taken.find((suit) => suit.id === id) || {}).owner || null }));
  },

  async cycle() {
    this.cycles += 1;
    const response = await fetch(station.config.dock.cycle, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'cycle-' + this.cycles, hatch: 'outer' }),
    });
    if (!response.ok) {
      console.warn('dockmaster › cycle refused (' + response.status + ')');
      return;
    }
    this.lastCycle = (await response.json()).at;
    station.ui.render();
  },

  async checkOutSuit() {
    const suit = this.suits().find((s) => !s.owner);
    const crew = station.config.dock.waiting.find((name) => !this.suits().some((s) => s.owner === name));
    if (!suit || !crew) return;
    const response = await fetch(station.config.dock.suits, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: suit.id, crew }),
    });
    if (!response.ok) {
      console.warn('dockmaster › suit checkout refused (' + response.status + ')');
      return;
    }
    this.issued.push({ id: suit.id, owner: crew });
    station.ui.render();
  },
};
