// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    med: {
      // Earth's crew service: the roster and the medical schedule. Sickbay musters the
      // crew against the roster, and acknowledges each next appointment.
      roster: '/api/crew/roster',
      schedule: '/api/crew/schedule',
      muster: '/api/crew/muster',
      ack: '/api/med/appointments/ack',
      // Today's muster, and how many crew are aboard.
      musterId: 'muster-0116',
      aboard: 6,
    },
  };
};
