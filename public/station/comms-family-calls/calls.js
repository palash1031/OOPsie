// Calls home: the crew's video calls to family on Earth. Earth books each call
// into a slot on the ground antennas, and Ground Link asks for them at boot.
station.calls = {
  list: [],

  queue(call) {
    this.list.push({ ...call, state: 'booking', status: null });
  },

  // Asks Earth to book one call.
  async book(call) {
    const response = await fetch(station.config.comms.calls, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...station.comms.authHeaders() },
      body: JSON.stringify({ id: call.id, crew: call.crew, with: call.with, slot: call.slot }),
    });
    if (!response.ok) {
      const error = new Error('call ' + call.id + ' rejected by ground (' + response.status + ')');
      error.status = response.status;
      throw error;
    }
    return response.json();
  },

  // Books every call that isn't booked yet, one at a time.
  async bookAll() {
    for (const call of this.list) {
      if (call.state === 'booked') continue;
      try {
        await this.book(call);
        call.state = 'booked';
        call.status = null;
      } catch (error) {
        call.state = 'rejected';
        call.status = error.status || 'no answer';
      }
    }
    station.ui.render();
  },
};
