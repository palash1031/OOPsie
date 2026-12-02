// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Stowage.
  const prefs = JSON.parse(localStorage.getItem('cargo.prefs') || '{}');

  return {
    cargo: {
      // Earth's logistics desk: the crew's open orders, where each one is, and delivery confirmations.
      orders: '/api/cargo/orders',
      // The items the crew asked Stowage to keep an eye on.
      watch: JSON.parse(localStorage.getItem('cargo.watch') || '[]'),
      sort: prefs.sort === 'name' ? 'name' : 'bin',
      ship: { craft: 'Mule C-10', due: '18 Dec 09:30 UTC' },
      manifestItems: 1216,
      unaccounted: 3,
      crew: { RUIZ: 'Cmdr. Ruiz', OSEI: 'Dr. Osei', TOLL: 'Eng. Toll', KIP: 'Kip' },
      bins: [
        { id: 'C-12', holds: 'Coffee filters', left: '12, just in' },
        { id: 'A-03', holds: 'Scrubber cartridges', left: '2 left' },
        { id: 'F-09', holds: 'Socks', left: '37 pairs' },
        { id: 'B-77', holds: 'Spare rubber duck', left: '1, just in case' },
      ],
    },
  };
};
