// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    dock: {
      // Earth sends the arrivals board. Dockmaster confirms each arrival and preps its hatch before it docks.
      arrivals: '/api/dock/arrivals',
      confirm: '/api/dock/confirm',
      prep: '/api/dock/prep',
      // The hatch is prepped this long before an arrival docks.
      prepLeadHours: 2,
    },
  };
};
