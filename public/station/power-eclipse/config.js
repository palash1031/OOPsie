// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's settings for Gridline, and its copy of the eclipse schedule, kept between shifts.
  const prefs = JSON.parse(localStorage.getItem('power.prefs') || '{}');
  const eclipseCache = JSON.parse(localStorage.getItem('power.eclipseCache') || '{}');

  return {
    power: {
      // Earth sends the grid's state and the eclipse schedule. Gridline sends back the battery's
      // charge plan: full before every eclipse.
      state: '/api/power/state',
      eclipses: '/api/power/eclipses',
      chargePlan: '/api/power/charge-plan',
      eclipseCache,
      view: ['loads', 'arrays', 'eclipses', 'breakers'].includes(prefs.view) ? prefs.view : 'loads',
    },
  };
};
