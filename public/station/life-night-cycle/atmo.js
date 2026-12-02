// Atmo: life support. It reads the air and the station clock from the sensors,
// sets the scrubber bypass valve and the fans from the crew's profile for the
// time of day, and sends Dr. Osei the quiet-hours noise report. Both read the
// profile through setting().
station.atmo = {
  /** The latest sensor sweep: { at, cycle, o2, co2, humidity, tempC, crew }. */
  readings: null,
  /** The valves and fans as Atmo set them: { profile, bypass, fans, status }. */
  applied: null,
  /** The quiet-hours noise report: { bypassOpen, fans, status }. */
  quiet: null,

  // One setting from a profile, or the fallback when the profile doesn't have it.
  setting(profile, key, fallback) {
    return profile[key] || fallback;
  },

  // Reads the air and the station clock, through Earth's relay.
  async load() {
    const response = await fetch(station.config.atmo.readings);
    if (!response.ok) {
      throw new Error('air readings unavailable (' + response.status + ')');
    }
    return response.json();
  },

  // Sets the scrubber bypass valve and the fans for a profile, and tells Earth.
  async applyProfile(id, name, profile) {
    const { defaults } = station.config.atmo;
    const bypass = this.setting(profile, 'bypass', defaults.bypass);
    const fans = this.setting(profile, 'fans', defaults.fans);
    this.applied = { profile: name, bypass, fans, status: 'setting' };
    station.ui.render();
    const response = await fetch(station.config.atmo.valves, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, profile: name, bypass, fans }),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.applied.status = 'rejected';
      throw new Error('valve setting rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.applied.status = 'set';
    return response.json();
  },

  // The quiet-hours noise report for Dr. Osei: whether the night profile leaves the bypass hissing, and how loud the fans run.
  async quietHours(id) {
    const { profiles, defaults } = station.config.atmo;
    const night = profiles.night || {};
    const report = { id, bypassOpen: this.setting(night, 'bypass', defaults.bypass) > 0, fans: this.setting(night, 'fans', defaults.fans) };
    this.quiet = { bypassOpen: report.bypassOpen, fans: report.fans, status: 'sending' };
    const response = await fetch(station.config.atmo.noise, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
    if (!response.ok) {
      const reply = await response.json();
      this.quiet.status = 'rejected';
      throw new Error('quiet-hours report rejected by ground (' + response.status + '): ' + reply.error);
    }
    this.quiet.status = 'sent';
    return response.json();
  },

  /** Done once Earth has taken the valve setting and the noise report. */
  settled() {
    return !!this.applied && this.applied.status === 'set' && !!this.quiet && this.quiet.status === 'sent';
  },

  // Reads the sensors if it hasn't yet, then sends Earth whatever Earth hasn't taken.
  async sync() {
    if (!this.readings) {
      try {
        this.readings = await this.load();
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    if (!this.readings) return;
    const stamp = this.readings.at.replace(':', '');
    if (!this.applied || this.applied.status !== 'set') {
      const cycle = this.readings.cycle;
      try {
        await this.applyProfile('valves-' + stamp, cycle, station.config.atmo.profiles[cycle] || {});
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    if (!this.quiet || this.quiet.status !== 'sent') {
      try {
        await this.quietHours('noise-' + stamp);
      } catch (error) {
        console.warn('atmo › ' + error.message);
      }
    }
    station.ui.render();
  },
};
