// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    dock: {
      // Earth keeps the port map. Dockmaster asks it to clear each arrival for a port, then preps that port.
      ports: '/api/dock/ports',
      requests: '/api/dock/requests',
      prep: '/api/dock/prep',
      // The next arrival, and the port the crew planned for it.
      plan: JSON.parse(localStorage.getItem('dock.plan') || '{}'),
      // What Earth gets ready before a vehicle docks.
      checklist: ['Pressurize the vestibule', 'Arm the capture latches', 'Docking lights on'],
    },
  };
};
