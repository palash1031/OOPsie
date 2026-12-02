// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Helm.
  const prefs = JSON.parse(localStorage.getItem('helm.prefs') || '{}');

  return {
    nav: {
      // Earth plans the burns; Helm arms them and shares each window with Mission Control.
      feed: '/api/nav/burns',
      arm: '/api/nav/arm',
      windows: '/api/nav/windows',
      windowMinutes: 12,
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      orbit: { periapsisKm: 412, apoapsisKm: 418 },
      fuel: { kg: 410, tankKg: 500 },
      // What the crew ticks off before every burn.
      checklist: JSON.parse(localStorage.getItem('helm.checklist') || '[]'),
    },
  };
};
