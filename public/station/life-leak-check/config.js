// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences, shared by every module.
  const prefs = JSON.parse(localStorage.getItem('crew.prefs') || '{}');

  return {
    atmo: {
      // The air and hatch sensors report through Earth's relay. Atmo checks the
      // hatches for leaks, and sends Earth the hourly pressure report.
      hatches: '/api/atmo/hatches',
      leak: '/api/atmo/leak',
      pressure: '/api/atmo/pressure',
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      // What Dr. Osei wants the air to be: the O2 to hold, and the most CO2 allowed.
      setpoints: { o2: 20.9, co2Max: 0.5, ...JSON.parse(localStorage.getItem('atmo.setpoints') || '{}') },
      // The names the crew gave the hatches, by hatch id.
      hatchNames: JSON.parse(localStorage.getItem('atmo.hatchNames') || '{}'),
    },
  };
};
