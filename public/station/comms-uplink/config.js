// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  const config = {
    comms: {
      endpoint: '/uplink',
      retries: Infinity,
      encoding: 'json',
    },
  };

  // Feature flags let ops change behaviour without shipping a deploy.
  const flags = JSON.parse(localStorage.getItem('station.flags') || '{}');

  if (flags.lowBandwidthComms) {
    // Solar flare playbook: squeeze comms down to plain text to save bandwidth.
    config.comms.encoding = 'text';
  }

  return config;
};
