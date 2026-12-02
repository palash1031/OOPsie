// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    med: {
      // The flight surgeon keeps a copy of the crew's prescriptions; Earth's pharmacy fills the weekly restock.
      rx: '/api/med/rx',
      restock: '/api/med/restock',
      // This week's restock order.
      order: 'RS-1213',
      // The crew Sickbay knows, by crew id.
      crew: {
        RUIZ: { name: 'Cmdr. Ruiz', role: 'Commander' },
        OSEI: { name: 'Dr. Osei', role: 'Medical officer' },
        TOLL: { name: 'Eng. Toll', role: 'Engineer' },
        KIP: { name: 'Kip', role: 'Intern' },
      },
    },
  };
};
