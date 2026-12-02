// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences, shared by every module.
  const prefs = JSON.parse(localStorage.getItem('crew.prefs') || '{}');

  return {
    atmo: {
      // The air sensors and the station clock report through Earth's relay. Atmo
      // sets the valves and fans for the time of day, and sends Dr. Osei the
      // quiet-hours noise report.
      readings: '/api/atmo/readings',
      valves: '/api/atmo/valves',
      noise: '/api/crew/noise',
      retryMs: 6000,
      quietHours: '22:00–06:00',
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      // What Dr. Osei wants the air to be: the O2 to hold, and the most CO2 allowed.
      setpoints: { o2: 20.9, co2Max: 0.5, ...JSON.parse(localStorage.getItem('atmo.setpoints') || '{}') },
      // The crew's profiles for the valves and fans, by cycle, as Toll set them.
      profiles: JSON.parse(localStorage.getItem('atmo.profiles') || '{}'),
      // What a profile gets for anything it leaves out: the day settings, in %.
      defaults: { bypass: 50, fans: 60 },
    },
  };
};
