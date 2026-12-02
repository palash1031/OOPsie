// EVA: suit telemetry. While a crew member is outside, their suit sends Earth a
// reading every 6 s, stamped with station time, so Mission Control can watch over them.
station.eva = {
  /** Readings sent this EVA. */
  sent: 0,
  /** 'pending' until Earth answers, then 'live' or 'rejected'. */
  state: 'pending',
  /** Readings Earth has turned down in a row. */
  rejected: 0,

  /** Who has the suit, from airlock.suits. */
  owner() {
    const suit = station.config.eva.suits.find((s) => s.id === station.config.eva.suit);
    return suit ? suit.owner : null;
  },

  async send(id = station.config.eva.suit + '-' + (this.sent + 1)) {
    this.sent += 1;
    const at = station.clock.now();
    const response = await fetch(station.config.eva.telemetry, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Station-Time': new Date(at).toUTCString() },
      body: JSON.stringify({ id, suit: station.config.eva.suit, crew: this.owner(), at: new Date(at).toISOString(), ...station.config.eva.readings }),
    });
    const reply = await response.json();
    if (!response.ok) {
      if (this.state !== 'rejected') console.warn('dockmaster › suit telemetry rejected (' + response.status + '): ' + reply.error);
      this.state = 'rejected';
      this.rejected += 1;
      return false;
    }
    this.state = 'live';
    this.rejected = 0;
    return true;
  },
};
