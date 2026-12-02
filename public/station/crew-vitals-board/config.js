// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    med: {
      // Earth's medical feed has everyone's latest vitals. The crew acknowledge theirs,
      // and the shift handoff goes to the flight surgeon.
      vitals: '/api/crew/vitals',
      ack: '/api/med/ack',
      handoff: '/api/med/handoff',
      // Today's shift handoff.
      shift: 'HO-0108',
    },
  };
};
