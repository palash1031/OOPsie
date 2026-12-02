// Sickbay: the crew's health. Dr. Osei picks crew for a checkup from Earth's
// roster; Sickbay books it with the flight surgeon and tells Earth who's in the room.
station.med = {
  /** Earth's crew roster: { id, name, role }, with Earth's numeric ids. */
  roster: [],
  /** The crew Dr. Osei picked for the checkup, by Earth's id, and the room it's in. */
  selected: [],
  room: null,
  /** Earth's answers: null until they arrive, then { ok, status, at }. */
  booking: null,
  report: null,

  // Dr. Osei's checkup, as she saved it.
  loadCheckup() {
    const saved = JSON.parse(localStorage.getItem('sickbay.checkup') || '{}');
    this.selected = saved.selected || [];
    this.room = saved.room || 'A';
  },

  async loadRoster() {
    const response = await fetch(station.config.med.roster);
    if (!response.ok) {
      throw new Error('no crew roster from Earth (' + response.status + ')');
    }
    this.roster = (await response.json()).crew;
  },

  // Whether a crew card, by its data-crew-id, is picked for the checkup.
  isSelected(id) {
    return this.selected.includes(id);
  },

  // The crew on the checkup: Earth's ids for every card that's picked.
  checkupCrew() {
    return station.ui
      .cardIds()
      .filter((id) => this.isSelected(id))
      .map(Number);
  },

  // Books a checkup with the flight surgeon.
  async book(id = station.config.med.booking, crew = this.checkupCrew()) {
    const response = await fetch(station.config.med.checkups, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, room: this.room, crew }),
    });
    const reply = await response.json();
    this.booking = { ok: response.ok, status: response.status, at: reply.at };
    if (!response.ok) {
      throw new Error('checkup rejected (' + response.status + '): ' + reply.error);
    }
    return reply;
  },

  // Tells Earth who's in the room for the checkup.
  async reportRoom() {
    const response = await fetch(station.config.med.room, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room: this.room, use: 'checkup', crew: this.checkupCrew() }),
    });
    const reply = await response.json();
    this.report = { ok: response.ok, status: response.status };
    if (!response.ok) {
      throw new Error('room report rejected (' + response.status + '): ' + reply.error);
    }
    return reply;
  },
};
