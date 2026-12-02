// Sickbay: the crew's health. The vitals board shows everyone's latest reading
// from Earth, with Dr. Osei's notes. Each crew member acknowledges their vitals,
// and the shift handoff, built from the same cards, goes to the flight surgeon.
station.med = {
  /** Earth's latest vitals for each crew member: { id, name, hr, spo2 }. */
  vitals: [],
  /** The board's crew: the vitals, with Dr. Osei's notes. */
  crew: [],
  /** Crew ids whose vitals are acknowledged. */
  acked: [],
  /** The handoff: null until Earth answers, then { ok, status }. */
  handedOff: null,

  async loadVitals() {
    const response = await fetch(station.config.med.vitals);
    if (!response.ok) {
      throw new Error('no vitals from Earth (' + response.status + ')');
    }
    this.vitals = (await response.json()).crew;
  },

  // The board's crew: Earth's vitals, each with Dr. Osei's note if she wrote one.
  load(notes = JSON.parse(localStorage.getItem('sickbay.notes') || '{}')) {
    this.crew = this.vitals.map((c) => ({ ...c, note: notes[c.id] || '' }));
  },

  // A crew member acknowledges their vitals.
  async ack(id) {
    const response = await fetch(station.config.med.ack, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crew: id }),
    });
    if (!response.ok) {
      throw new Error('acknowledgement rejected (' + response.status + ')');
    }
    this.acked.push(id);
  },

  // Sends the shift handoff to the flight surgeon: the board's cards, as HTML.
  async handoff(id = station.config.med.shift) {
    const html = this.crew.map((c) => station.ui.card(c)).join('');
    const response = await fetch(station.config.med.handoff, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, html }),
    });
    const reply = await response.json();
    this.handedOff = { ok: response.ok, status: response.status };
    if (!response.ok) {
      throw new Error('handoff rejected (' + response.status + '): ' + reply.error);
    }
    return reply;
  },
};
