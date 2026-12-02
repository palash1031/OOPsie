// Sickbay: the crew's health. Dr. Osei writes the crew's prescriptions in Sickbay,
// and every dose is checked before it goes to the flight surgeon or the pharmacy.
station.med = {
  /** What the flight surgeon has: null until Earth answers, then { valid, total }. */
  synced: null,

  // The crew's prescriptions, as Dr. Osei wrote them.
  prescriptions() {
    return JSON.parse(localStorage.getItem('sickbay.rx') || '[]');
  },

  /** A dose as Sickbay writes it: a whole number of milligrams, like 200mg. */
  DOSE: /^\d+mg$/g,

  validDose(dose) {
    return this.DOSE.test(dose);
  },

  // Sends the prescriptions to the flight surgeon, each marked valid or not.
  async syncRx() {
    const rx = this.prescriptions().map((p) => ({ crew: p.crew, item: p.item, dose: p.dose, valid: this.validDose(p.dose) }));
    const valid = rx.filter((p) => p.valid).length;
    if (valid < rx.length) {
      console.warn('sickbay › ' + (rx.length - valid) + ' of ' + rx.length + ' prescriptions failed validation');
    }
    const response = await fetch(station.config.med.rx, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rx }),
    });
    if (!response.ok) {
      throw new Error('prescriptions not synced (' + response.status + ')');
    }
    this.synced = { valid, total: rx.length };
  },
};
