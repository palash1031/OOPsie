// Reclaim: the water loop. It fills the suits' water packs for every spacewalk on
// Earth's EVA plan, and the fountain's bottles, and tells Earth about every fill.

/** Millilitres in a standard fill, for anyone who doesn't ask for an amount. */
const STANDARD_FILL = 500;
/** The most a water pack holds, in millilitres. */
const MAX_FILL = 750;

station.water = {
  /** Today's EVA plan from Earth: { eva, packs: [{ crew, ml }] }. */
  plan: null,
  /** Every fill so far, by id: { crew, ml, status, error }. */
  fills: {},

  // Fills a water pack (or a bottle at the fountain) and tells Earth.
  async fill(crew, ml = STANDARD_FILL, id = 'FILL-' + crew) {
    const amount = Math.min(ml, MAX_FILL);
    this.fills[id] = { crew, ml: amount, status: 'filling' };
    const response = await fetch(station.config.water.fill, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, crew, ml: amount }),
    });
    const reply = await response.json();
    if (!response.ok) {
      this.fills[id] = { crew, ml: amount, status: 'rejected', error: reply.error };
      throw new Error('fill for ' + crew + ' rejected by Earth (' + response.status + '): ' + reply.error);
    }
    this.fills[id] = { crew, ml: amount, status: 'filled' };
    return amount;
  },

  // Today's EVA plan, then a water pack for everyone going out.
  async loadEvaPlan() {
    const response = await fetch(station.config.water.evaPlan);
    if (!response.ok) {
      throw new Error('no EVA plan from Earth (' + response.status + ')');
    }
    this.plan = await response.json();
    station.ui.render();
    return Promise.all(this.plan.packs.map((pack) => this.fill(pack.crew, pack.ml, this.plan.eva + '-' + pack.crew)));
  },

  // The fountain's quick fill: one tap for a bottle. As on Earth's plans, null asks for the standard fill.
  quickFill(id = 'QF-FOUNTAIN') {
    return this.fill('FOUNTAIN', null, id);
  },
};
