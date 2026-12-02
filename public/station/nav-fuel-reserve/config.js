// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Helm.
  const prefs = JSON.parse(localStorage.getItem('helm.prefs') || '{}');

  return {
    nav: {
      // Earth keeps the fuel books. Helm plans burns against them, and reports the total every day.
      fuel: '/api/nav/fuel',
      plan: '/api/nav/plan',
      report: '/api/nav/fuel-report',
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      // How the fuel card shows mass: kg or lb.
      fuelUnits: localStorage.getItem('helm.fuelUnits') === 'lb' ? 'lb' : 'kg',
      tankKg: 500,
      orbit: { periapsisKm: 412, apoapsisKm: 418 },
      speedKmS: 7.66,
      // The next burn on the plan.
      burn: { id: 'B-81', kind: 'prograde', dv: 0.6 },
    },
  };
};
