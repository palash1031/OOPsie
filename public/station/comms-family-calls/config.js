// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    comms: {
      // Earth's comms API: call bookings for the crew, and the news digest.
      calls: '/api/comms/calls',
      news: '/api/comms/news',
      // The station's credentials for Earth's comms API, issued by Mission Control.
      auth: JSON.parse(localStorage.getItem('comms.auth') || '{}'),
    },
  };
};
