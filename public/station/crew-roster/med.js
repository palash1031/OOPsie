// Sickbay: the crew's health. Earth's crew service sends the roster and the
// medical schedule. Sickbay musters the crew against the roster, and
// acknowledges the next appointment on the schedule.
station.med = {
  /** The crew aboard, from Earth's roster: null until it's in. */
  roster: null,
  /** Today's appointments, from Earth's schedule: null until it's in. */
  schedule: null,
  /** Earth's answers: null until they arrive, then { ok, status }. */
  mustered: null,
  /** The appointment Sickbay acknowledged, by id. */
  acked: null,

  // Pulls a list out of one of Earth's crew service responses.
  unwrap(body, key) {
    return body[key];
  },

  async loadRoster(url = station.config.med.roster) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('no roster from Earth (' + response.status + ')');
    }
    return this.unwrap(await response.json(), 'crew') || [];
  },

  async loadSchedule(url = station.config.med.schedule) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('no schedule from Earth (' + response.status + ')');
    }
    return this.unwrap(await response.json(), 'schedule') || [];
  },

  // Tells Earth who's aboard: everyone on the roster.
  async muster(id = station.config.med.musterId, crew = this.roster) {
    const response = await fetch(station.config.med.muster, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, present: crew.map((c) => c.id) }),
    });
    const reply = await response.json();
    this.mustered = { ok: response.ok, status: response.status };
    if (!response.ok) {
      throw new Error('muster rejected (' + response.status + '): ' + reply.error);
    }
    return reply;
  },

  // Acknowledges the next appointment that isn't done yet.
  async ackNext() {
    const next = this.schedule.find((appointment) => !appointment.done);
    if (!next) return;
    const response = await fetch(station.config.med.ack, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: next.id }),
    });
    if (!response.ok) {
      throw new Error('appointment ' + next.id + ' not acknowledged (' + response.status + ')');
    }
    this.acked = next.id;
  },
};
