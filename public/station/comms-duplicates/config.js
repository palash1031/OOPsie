// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  const prefs = JSON.parse(localStorage.getItem('comms.prefs') || '{}');
  return {
    comms: {
      messages: '/api/comms/messages',
      // How long the outbox keeps retrying what Earth turned down, every 6 s.
      retries: prefs.retries === 'forever' ? Infinity : Number(prefs.retries) || 3,
      retryMs: 6000,
    },
  };
};
