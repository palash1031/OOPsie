// The cabin fans. They run everywhere, and boost wherever the CO2 is worst, to
// clear it faster. Earth signs off on every boost.
station.vent = {
  /** The cabin the fans are boosting. */
  boosted: null,
  /** What Earth made of the boost: 'asking', 'boosting' or 'rejected'. */
  status: null,

  async boost() {
    const worst = station.atmo.worst(station.atmo.readings.cabins);
    this.boosted = worst.cabin;
    this.status = 'asking';
    const response = await fetch(station.config.atmo.fans, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cabin: worst.cabin, ppm: worst.ppm }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.status = 'rejected';
      throw new Error('fan boost rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.status = 'boosting';
    return response.json();
  },
};
