// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    comms: {
      // Deep-space packet mode: everything Ground Link sends goes to Earth as a base64 packet.
      packets: '/api/comms/packets',
    },
  };
};
