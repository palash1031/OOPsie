// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    // The station clock's correction, for when it drifts from Earth's. Kept in station.clock.
    clock: JSON.parse(localStorage.getItem('station.clock') || '{"offsetMs":0}'),
    eva: {
      // While someone is outside, their suit sends Earth a reading every 6 s.
      telemetry: '/api/airlock/suits/telemetry',
      intervalMs: 6000,
      suit: 'EMU-2',
      // Who has which suit. Kept in airlock.suits.
      suits: JSON.parse(localStorage.getItem('airlock.suits') || '[]'),
      // The suit's last readings: O2 tank, cabin CO2, suit pressure.
      readings: { o2: 87, co2: 0.4, kPa: 29.6 },
    },
    dock: {
      // Every hatch event goes to Earth's hatch log.
      hatchLog: '/api/airlock/hatch-log',
      events: [{ hatch: 'outer', event: 'Opened for EVA', crew: 'TOLL' }],
    },
  };
};
