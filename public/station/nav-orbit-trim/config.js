// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Helm.
  const prefs = JSON.parse(localStorage.getItem('helm.prefs') || '{}');
  // The orbit trim the crew set up in Helm: how much Δv, and in which thrust mode.
  const trim = JSON.parse(localStorage.getItem('helm.trim') || '{}');

  return {
    nav: {
      // Earth tracks the orbit, and clears every firing before the thrusters go.
      orbit: '/api/nav/orbit',
      thrust: '/api/nav/thrust',
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      speedKmS: 7.66,
      fuel: { kg: 410, tankKg: 500 },
      trim: { id: 'TRIM-7', deltaV: trim.deltaV, mode: trim.mode },
      // Once an orbit, station-keeping nudges the station back into its box.
      keeping: { id: 'SK-31', everyMin: 92 },
    },
  };
};
