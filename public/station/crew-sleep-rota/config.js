// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    med: {
      // Earth keeps tonight's sleep rota, and who has the night watch.
      rota: '/api/crew/rota',
      watch: '/api/crew/watch',
      tonight: { id: '1231', label: '31 Dec, New Year’s Eve' },
      // Lights out, bunk by bunk, staggered so the corridor is never busy.
      lightsOut: ['22:00', '23:30', '22:30', '23:00', '22:00', '22:00'],
      // The crew Sickbay knows, by crew id.
      crew: { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' },
    },
  };
};
