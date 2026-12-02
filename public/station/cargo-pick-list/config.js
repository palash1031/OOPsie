// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  return {
    cargo: {
      // Earth's logistics desk: today's pick list, the bins, and the route through the hold.
      picks: '/api/cargo/picks',
      bins: '/api/cargo/bins',
      route: '/api/cargo/route',
      // Which edition of logistics' API docs Stowage was written against.
      docs: JSON.parse(localStorage.getItem('cargo.docsVersion') || 'null'),
      ship: { craft: 'Mule C-12', due: '15 Jan 08:00 UTC' },
      manifestItems: 1240,
      unaccounted: 3,
    },
  };
};
