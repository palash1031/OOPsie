// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences, shared by every module.
  const prefs = JSON.parse(localStorage.getItem('crew.prefs') || '{}');

  return {
    atmo: {
      // Fresh air readings come down Earth's relay every few seconds. Atmo keeps
      // Earth's live view of the air up to date, and sends the Commander's
      // acknowledgement of what the dial shows.
      readings: '/api/atmo/readings',
      state: '/api/atmo/state',
      ack: '/api/atmo/ack',
      pollMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      // What Dr. Osei wants the air to be: the O2 to hold, and the most CO2 allowed.
      setpoints: { o2: 20.9, co2Max: 0.5, ...JSON.parse(localStorage.getItem('atmo.setpoints') || '{}') },
      // The last reading Atmo saw before its restart, shown until a fresh one arrives.
      lastKnown: JSON.parse(localStorage.getItem('atmo.lastKnown') || '{}'),
    },
  };
};
