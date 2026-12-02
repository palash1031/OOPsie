// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's settings for Gridline, and their own short names for some of the loads.
  const prefs = JSON.parse(localStorage.getItem('power.prefs') || '{}');
  const labels = JSON.parse(localStorage.getItem('power.labels') || '{}');

  return {
    power: {
      // Earth sends the grid's state. In an eclipse, Gridline plans which loads to shed
      // and which breakers to lock until sunrise, and Earth signs both off.
      state: '/api/power/state',
      shed: '/api/power/shed',
      locks: '/api/power/locks',
      // Loads that keep their power through an eclipse, most vital first.
      critical: ['life', 'comms', 'nav'],
      view: prefs.view === 'breakers' ? 'breakers' : 'loads',
      labels,
    },
  };
};
