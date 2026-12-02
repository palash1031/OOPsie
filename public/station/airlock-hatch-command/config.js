// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    dock: {
      // Earth's hatch controller. Dockmaster reads the hatches, and sends it each change.
      hatches: '/api/airlock/hatches',
      // Who's between the hatches right now.
      crew: ['TOLL', 'OSEI'],
    },
    suits: {
      // Earth tracks each suit's status.
      endpoint: '/api/airlock/suits',
      // Who has which suit. Kept in airlock.suits.
      assigned: JSON.parse(localStorage.getItem('airlock.suits') || '[]'),
    },
  };
};
