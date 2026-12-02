// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The crew's display preferences for Stowage.
  const prefs = JSON.parse(localStorage.getItem('cargo.prefs') || '{}');

  return {
    cargo: {
      // Earth's logistics desk: resupply orders say what comes up on the next ship,
      // downmass lists say what goes home on it.
      orders: '/api/cargo/orders',
      downmass: '/api/cargo/downmass',
      sort: prefs.sort === 'name' ? 'name' : 'bin',
      ship: { craft: 'Mule C-9', due: '4 Dec 14:00 UTC' },
      manifestItems: 1204,
      unaccounted: 3,
      // The last order Earth delivered.
      lastOrder: JSON.parse(localStorage.getItem('cargo.lastOrder') || 'null'),
      bins: [
        { id: 'C-12', holds: 'Coffee filters', left: '0 left' },
        { id: 'A-03', holds: 'Scrubber cartridges', left: '2 left' },
        { id: 'F-09', holds: 'Socks', left: '7 pairs' },
        { id: 'B-77', holds: 'Spare rubber duck', left: '1, just in case' },
      ],
      // The crew's paperwork for the next ship.
      resupply: {
        id: 'R-31',
        lines: [
          { item: 'Coffee filters', qty: 12, note: 'the Commander’s', bin: 'C-12' },
          { item: 'Scrubber cartridges', qty: 4, bin: 'A-03' },
          { item: 'Socks', qty: 30, bin: 'F-09' },
        ],
      },
      goingHome: {
        id: 'D-12',
        lines: [
          { item: 'Blood samples', qty: 6, note: 'keep cold' },
          { item: 'Trash bags', qty: 9 },
          { item: 'Broken drill', qty: 1, note: 'Toll says it came like that' },
        ],
      },
    },
  };
};
