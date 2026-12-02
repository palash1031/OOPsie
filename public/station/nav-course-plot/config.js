// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Helm.
  const prefs = JSON.parse(localStorage.getItem('helm.prefs') || '{}');
  // The autopilot's settings. With debris watch on, a debris warning sends it to the safe orbit.
  const autopilot = JSON.parse(localStorage.getItem('helm.autopilot') || '{}');

  return {
    nav: {
      // Earth plans the course to each target. Helm arms the plan, and tells Mission Control how it's dodging debris.
      plan: '/api/nav/plan',
      armPlan: '/api/nav/arm-plan',
      debris: '/api/nav/debris',
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      orbit: { periapsisKm: 412, apoapsisKm: 418 },
      speedKmS: 7.66,
      debrisWatch: autopilot.debrisWatch === true,
      // Where the mission is headed, and where the autopilot goes to dodge debris.
      mission: 'L2-RELAY',
      safeOrbit: 'SAFE-ORBIT',
      targets: { 'L2-RELAY': 'relay transfer', 'SAFE-ORBIT': 'debris avoidance', 'MOON-VIEW': 'photo pass' },
      // The debris warning on the board this shift.
      warning: { id: 'DEB-4471', object: 'bolt, 1998', closest: '2026-12-26T07:02:00.000Z' },
    },
  };
};
