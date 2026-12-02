// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences, shared by every module.
  const prefs = JSON.parse(localStorage.getItem('crew.prefs') || '{}');

  return {
    atmo: {
      // The cabin sensors report through Earth's relay. Atmo raises the worst-cabin
      // alarm with Earth, and boosts the fans where the CO2 is worst.
      cabins: '/api/atmo/cabins',
      worst: '/api/atmo/worst',
      fans: '/api/atmo/fans',
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      // What Dr. Osei wants the air to be: the O2 to hold, and the most CO2 any cabin may have.
      setpoints: { o2: 20.9, co2MaxPpm: 2500, ...JSON.parse(localStorage.getItem('atmo.setpoints') || '{}') },
      // The names the crew gave their cabins, by cabin number.
      cabinNames: JSON.parse(localStorage.getItem('atmo.cabins') || '{}'),
    },
  };
};
