// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's settings for Gridline, and each array's calibration: how far it sits off true.
  const prefs = JSON.parse(localStorage.getItem('power.prefs') || '{}');
  const calibration = JSON.parse(localStorage.getItem('power.arrays') || '{}');

  return {
    power: {
      // Earth sends the grid's state and where the Sun is. Gridline turns the arrays to face it,
      // reports their angles, and sends Earth the battery's charge plan.
      state: '/api/power/state',
      sun: '/api/power/sun',
      arrays: '/api/power/arrays',
      chargePlan: '/api/power/charge-plan',
      // Tracking: a first turn soon after boot, then one every 6 s.
      firstTrackMs: 1500,
      trackEveryMs: 6000,
      calibration,
      view: ['loads', 'arrays', 'breakers'].includes(prefs.view) ? prefs.view : 'loads',
    },
  };
};
