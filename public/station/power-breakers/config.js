// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's settings for Gridline, and their own names for the breakers.
  const prefs = JSON.parse(localStorage.getItem('power.prefs') || '{}');
  const names = JSON.parse(localStorage.getItem('power.breakerNames') || '{}');

  return {
    power: {
      // Earth sends the grid's state and reads every breaker. Gridline closes the ones it must
      // before an eclipse, and Earth confirms the station is ready for it.
      state: '/api/power/state',
      breakers: '/api/power/breakers/',
      ready: '/api/power/eclipse-ready',
      allBreakers: ['LS-1', 'LS-2', 'LS-3', 'LS-4'],
      // The backups that carry the station on battery: closed before every eclipse.
      eclipseBreakers: ['LS-2', 'LS-4'],
      names: { 'LS-1': 'Life support main', 'LS-2': 'Bus B, line 2', 'LS-3': 'Galley', 'LS-4': 'Comms backup', ...names },
      view: ['loads', 'arrays', 'eclipses', 'breakers'].includes(prefs.view) ? prefs.view : 'loads',
    },
  };
};
