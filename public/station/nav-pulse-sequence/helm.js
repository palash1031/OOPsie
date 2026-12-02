// Helm: the station's thruster pulses. A manoeuvre is a sequence of short pulses,
// 300 ms apart, and Earth fires each one. The debris dodge and the attitude hold
// after it both go through station.helm.sequence.
station.helm = {
  /** What Earth said to each pulse of the dodge and of the hold, in order. */
  dodgeAnswers: null,
  holdAnswers: null,
  dodged: false,
  holding: false,

  // Fires one pulse with Earth. Resolves with what Helm sent and whether Earth fired it.
  async fire(pulse) {
    // Earth only wants the pulse's id, its thruster, and how long to fire.
    const { id, thruster, ms } = pulse || {};
    const sent = { id, thruster, ms };
    const response = await fetch(station.config.nav.pulse, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sent),
    });
    if (!response.ok) {
      const reply = await response.json();
      return { sent, fired: false, error: 'rejected (' + response.status + '): ' + reply.error };
    }
    return { sent, fired: true };
  },

  // Runs a step after a delay, and resolves with what it returns.
  after(ms, step) {
    return new Promise((resolve) => setTimeout(() => resolve(step()), ms));
  },

  // Fires pulses one after another, 300 ms apart. Resolves with Earth's answer to each, in order.
  sequence(pulses) {
    const answers = [];
    for (var i = 0; i < pulses.length; i++) {
      answers.push(this.after(i * 300, () => this.fire(pulses[i])));
    }
    return Promise.all(answers);
  },

  // The debris dodge: three quick pulses to step out of the debris' way.
  async dodge() {
    return this.sequence(station.config.nav.dodge);
  },

  // The attitude hold: two roll pulses to settle the station after the dodge.
  async hold() {
    return this.sequence(station.config.nav.hold);
  },

  /** Done once every pulse of the dodge and the hold has fired. */
  settled() {
    return this.dodged && this.holding;
  },

  // Runs the dodge, then the hold, whichever hasn't gone through yet.
  async sync() {
    if (!this.dodged) {
      this.dodgeAnswers = await this.dodge();
      this.dodged = this.dodgeAnswers.every((answer) => answer.fired);
      station.ui.render();
      if (!this.dodged) this.warn('debris dodge', this.dodgeAnswers);
    }
    if (!this.holding) {
      this.holdAnswers = await this.hold();
      this.holding = this.holdAnswers.every((answer) => answer.fired);
      if (!this.holding) this.warn('attitude hold', this.holdAnswers);
    }
    station.ui.render();
  },

  // One Console warning for a manoeuvre that didn't go through.
  warn(name, answers) {
    const missed = answers.filter((answer) => !answer.fired);
    console.warn('helm › ' + name + ' failed: ' + missed.length + ' of ' + answers.length + ' pulses ' + missed[0].error);
  },
};
