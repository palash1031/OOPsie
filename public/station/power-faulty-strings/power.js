// Gridline: the station's power. Each solar array is wired in strings, and a string
// that faults has to come off the bus before it cooks something. Gridline reads the
// strings from Earth, isolates the faulty ones, tells Earth which strings are live,
// and sends the power budget the live strings add up to.
station.power = {
  /** Every string, as Earth read it: [{ id, kw, fault }]. */
  strings: [],
  /** The strings Gridline keeps on the bus. */
  active: [],
  /** When Earth read the strings. */
  readAt: null,
  /** Earth's answers: 'pending', 'confirmed' or 'rejected'. */
  activeStatus: 'pending',
  budgetStatus: 'pending',
  /** The budget Gridline last sent, in kW. */
  budgetKw: null,

  // Takes every faulty string off the bus. What's left is live.
  isolate(strings) {
    for (let i = 0; i < strings.length; i++) {
      if (strings[i].fault) strings.splice(i, 1);
    }
    return strings;
  },

  // Reads the strings from Earth, isolates the faulty ones, and tells Earth which strings are live.
  async refresh(id = 'active-1', url = station.config.power.strings) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('string readings unavailable (' + response.status + ')');
    }
    const reading = await response.json();
    this.strings = reading.strings;
    this.readAt = reading.at;
    this.active = this.isolate(reading.strings.slice());
    station.ui.render();

    const sent = await fetch(station.config.power.active, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, active: this.active.map((string) => string.id) }),
    });
    if (!sent.ok) {
      const reply = await sent.json();
      this.activeStatus = 'rejected';
      console.warn('gridline › active strings rejected by ground (' + sent.status + '): ' + reply.error);
    } else {
      this.activeStatus = 'confirmed';
    }
    station.ui.render();
  },

  // The power budget: what the live strings make. Earth plans the station's loads against it.
  async budget(id = 'budget-1') {
    const kw = Math.round(this.active.reduce((sum, string) => sum + string.kw, 0) * 10) / 10;
    const response = await fetch(station.config.power.budget, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, kw, strings: this.active.map((string) => string.id) }),
    });
    this.budgetKw = kw;
    if (!response.ok) {
      const reply = await response.json();
      this.budgetStatus = 'rejected';
      console.warn('gridline › power budget rejected by ground (' + response.status + '): ' + reply.error);
    } else {
      this.budgetStatus = 'confirmed';
    }
    station.ui.render();
  },
};
