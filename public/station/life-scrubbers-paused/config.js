// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences, shared by every module.
  const prefs = JSON.parse(localStorage.getItem('crew.prefs') || '{}');

  return {
    atmo: {
      // The air sensors report through Earth's relay. Atmo tells Earth what the
      // scrubbers are doing, and beams its telemetry down.
      readings: '/api/atmo/readings',
      scrubbers: '/api/atmo/scrubbers',
      telemetry: '/api/telemetry',
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      // What Dr. Osei wants the air to be: the O2 to hold, and the most CO2 allowed.
      setpoints: { o2: 20.9, co2Max: 0.5, ...JSON.parse(localStorage.getItem('atmo.setpoints') || '{}') },
    },
  };
};
