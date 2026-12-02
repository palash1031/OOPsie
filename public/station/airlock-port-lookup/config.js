// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    dock: {
      // Earth keeps the port map and knows each port by name. Dockmaster looks up the
      // next arrival's port there, then assigns its berth.
      ports: '/api/dock/ports',
      berth: '/api/dock/berth',
      retryMs: 6000,
      arriving: 'Mule C-9',
      // Which port each vehicle docks at, as the crew assigned them.
      assignments: JSON.parse(localStorage.getItem('dock.assignments') || '{}'),
    },
  };
};
