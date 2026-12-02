// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Helm.
  const prefs = JSON.parse(localStorage.getItem('helm.prefs') || '{}');
  // Which nav sensors the crew keeps on Helm's sensor strip.
  const sensors = JSON.parse(localStorage.getItem('helm.sensors') || '{}');

  return {
    nav: {
      // Earth sends the nav sensors' status. Helm plots the next leg, and reports back what it sees.
      status: '/api/nav/status',
      plot: '/api/nav/plot',
      health: '/api/nav/health',
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      orbit: { periapsisKm: 412, apoapsisKm: 418 },
      speedKmS: 7.66,
      show: Array.isArray(sensors.show) ? sensors.show : ['gps', 'stars'],
      // The next leg Helm plots, once it knows where the station is.
      leg: { id: 'PLOT-12', to: 'RELAY-2' },
    },
  };
};
