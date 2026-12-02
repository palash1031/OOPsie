// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    comms: {
      // The questions the crew saved in Ask Earth. Ground Link asks them again at boot.
      searches: JSON.parse(localStorage.getItem('comms.searches') || '[]'),
    },
  };
};
