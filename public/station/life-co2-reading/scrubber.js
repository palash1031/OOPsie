// The scrubber controller. It sets how hard the CO2 scrubbers work from the
// cabins' average CO2, and tells Earth the rate it picked.
station.scrubber = {
  /** The duty Atmo picked for the scrubbers, in %. */
  rate: null,
  /** Whether Earth took the rate: 'setting', 'set' or 'rejected'. */
  status: null,

  // Full duty at Dr. Osei's CO2 limit and above, and never below a 20% idle.
  rateFor(avg) {
    const { co2Max } = station.config.atmo.setpoints;
    return Math.round(Math.min(100, Math.max(20, (avg / co2Max) * 100)));
  },

  async adjust(values) {
    this.rate = this.rateFor(station.atmo.average(values));
    this.status = 'setting';
    const response = await fetch(station.config.atmo.scrubbers, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rate: this.rate }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.status = 'rejected';
      throw new Error('scrubber rate rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.status = 'set';
    return response.json();
  },
};
