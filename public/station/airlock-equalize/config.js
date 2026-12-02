// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    dock: {
      // Earth reads the airlock's and the cabin's pressure. The outer hatch opens through Earth's hatch controller.
      pressure: '/api/airlock/pressure',
      hatch: '/api/airlock/hatch',
    },
    eva: {
      // Earth approves every EVA before anyone goes out.
      prep: '/api/airlock/eva-prep',
      crew: 'TOLL',
      suit: 'EMU-2',
    },
  };
};
