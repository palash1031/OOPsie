// The sleep rota: six bunks, and who sleeps in which tonight. The crew pick in
// turn, and each gets the next bunk. Sickbay sends the rota to Earth, and the
// night watch goes to whoever sleeps last.
station.rota = {
  /** The crew, in the order they picked. */
  order: [],
  /** Tonight's six bunks, bunk 1 first: { crew } each. */
  slots: [],
  /** Earth's answers: null until they arrive, then { ok, status }. */
  sent: null,
  watch: null,

  // The picking order, as saved.
  load() {
    this.order = JSON.parse(localStorage.getItem('sickbay.rota') || '{}').order || [];
  },

  // Six empty bunks.
  reset() {
    this.slots = Array(6).fill({ crew: null });
  },

  // Gives each crew member the next bunk, in the order they picked.
  assign(order) {
    order.forEach((name, i) => {
      this.slots[i].crew = name;
    });
  },

  // Sends tonight's rota to Earth.
  async send(id = 'rota-' + station.config.med.tonight.id) {
    const bunks = this.slots.map((slot, i) => ({ bunk: i + 1, crew: slot.crew }));
    const response = await fetch(station.config.med.rota, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, bunks }),
    });
    const reply = await response.json();
    this.sent = { ok: response.ok, status: response.status };
    if (!response.ok) {
      throw new Error('rota rejected (' + response.status + '): ' + reply.error);
    }
    return reply;
  },

  // Whoever sleeps last stays up until their lights out: { crew, until }.
  awake() {
    const { lightsOut } = station.config.med;
    let last = null;
    this.slots.forEach((slot, i) => {
      if (slot.crew && (!last || lightsOut[i] > last.until)) last = { crew: slot.crew, until: lightsOut[i] };
    });
    return last;
  },

  // Tells Earth who has the night watch.
  async nightWatch() {
    const awake = this.awake();
    const response = await fetch(station.config.med.watch, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'watch-' + station.config.med.tonight.id, awake: awake && awake.crew, until: awake && awake.until }),
    });
    const reply = await response.json();
    this.watch = { ok: response.ok, status: response.status };
    if (!response.ok) {
      throw new Error('night watch rejected (' + response.status + '): ' + reply.error);
    }
    return reply;
  },
};
