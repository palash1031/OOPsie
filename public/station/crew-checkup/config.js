// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    med: {
      // Earth's crew roster; the flight surgeon books checkups and keeps track of who's in sickbay.
      roster: '/api/crew',
      checkups: '/api/med/checkups',
      room: '/api/med/room',
      // Today's checkup booking.
      booking: 'CK-1222',
    },
  };
};
