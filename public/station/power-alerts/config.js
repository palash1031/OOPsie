// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's settings for Gridline, and their own names for the breakers.
  const prefs = JSON.parse(localStorage.getItem('power.prefs') || '{}');
  const names = JSON.parse(localStorage.getItem('power.breakerNames') || '{}');

  return {
    power: {
      // Earth sends the grid's state, with any active alerts. Gridline reports back how the
      // grid stands, and the engineer on watch works the breakers by hand.
      state: '/api/power/state',
      status: '/api/power/status',
      breakers: '/api/power/breakers/',
      names: { 'LS-1': 'Life support main', 'LS-2': 'Bus B, line 2', 'LS-3': 'Bus C, line 1', 'LS-4': 'Comms backup', ...names },
      view: ['loads', 'arrays', 'eclipses', 'breakers'].includes(prefs.view) ? prefs.view : 'loads',
    },
  };
};
