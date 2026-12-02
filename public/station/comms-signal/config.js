// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The band the crew tunes the signal meter to.
  const signal = JSON.parse(localStorage.getItem('comms.signal') || '{}');
  return {
    comms: {
      uplink: '/uplink',
      band: '/api/comms/band',
      signal: '/api/comms/signal',
      bandName: signal.band || 'S',
      // The signal meter asks Earth for a reading every 6 s.
      pollMs: 6000,
    },
  };
};
