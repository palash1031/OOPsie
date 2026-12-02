// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's settings for Gridline, and the arrays they've set up (with each one's calibration).
  const prefs = JSON.parse(localStorage.getItem('power.prefs') || '{}');
  const arrays = JSON.parse(localStorage.getItem('power.arrays') || '{}');

  return {
    power: {
      // Earth reads every solar string. Gridline takes the faulty ones off the bus, tells Earth
      // which are live, and sends the power budget the live ones add up to.
      strings: '/api/power/strings',
      active: '/api/power/active',
      budget: '/api/power/budget',
      arrays: Object.keys(arrays),
      view: ['loads', 'arrays', 'eclipses', 'breakers'].includes(prefs.view) ? prefs.view : 'loads',
    },
  };
};
