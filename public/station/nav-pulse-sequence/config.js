// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Helm.
  const prefs = JSON.parse(localStorage.getItem('helm.prefs') || '{}');

  return {
    nav: {
      // Earth fires each thruster pulse Helm asks for, and logs it.
      pulse: '/api/nav/pulse',
      retryMs: 6000,
      units: prefs.units === 'imperial' ? 'imperial' : 'metric',
      orbit: { periapsisKm: 412, apoapsisKm: 418 },
      speedKmS: 7.66,
      // The debris the crew is tracking, as they noted it.
      debris: JSON.parse(localStorage.getItem('helm.debris') || '{}'),
      // The dodge: one short pulse on each of three quads.
      dodge: [
        { id: 'P1', thruster: 'Q1', ms: 400 },
        { id: 'P2', thruster: 'Q2', ms: 400 },
        { id: 'P3', thruster: 'Q3', ms: 250 },
      ],
      // The attitude hold: two roll pulses that settle the station after the dodge.
      hold: [
        { id: 'H1', thruster: 'R1', ms: 120 },
        { id: 'H2', thruster: 'R3', ms: 120 },
      ],
    },
  };
};
