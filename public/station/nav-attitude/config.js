// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Helm.
  const prefs = JSON.parse(localStorage.getItem('helm.prefs') || '{}');
  // How the crew likes the attitude compass drawn.
  const compass = JSON.parse(localStorage.getItem('helm.compass') || '{}');

  return {
    nav: {
      // Earth sends where the Sun and Earth are. Helm turns the arrays to the Sun and the antenna to Earth.
      sun: '/api/nav/sun',
      attitude: '/api/nav/attitude',
      antenna: '/api/nav/antenna',
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      orbit: { periapsisKm: 412, apoapsisKm: 418 },
      speedKmS: 7.66,
      northUp: compass.north !== 'down',
    },
  };
};
