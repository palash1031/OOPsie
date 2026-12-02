// Station Localhost: shared configuration.
// Every module reads its settings from station.config, built once at boot.
window.station = window.station || {};

station.loadConfig = function loadConfig() {
  // The handheld scanner the crew uses on bin labels, as it was set up.
  const scanner = JSON.parse(localStorage.getItem('cargo.scanner') || '{}');

  return {
    cargo: {
      // Earth keeps the map of the hold: what's in each bin, and every restock.
      bins: '/api/cargo/bins',
      restock: '/api/cargo/restock',
      scanner: { model: scanner.model || 'unknown', prefix: scanner.prefix || '' },
      manifestItems: 1228,
      unaccounted: 3,
      // This morning's scans, waiting on the scanner for Stowage to look up.
      queued: ['BIN:C-12', 'BIN:A-03'],
      // The coffee filters went into C-12; the crew scanned the bin as they filled it.
      restocked: { code: 'BIN:C-12', item: 'Coffee filters', qty: 12 },
    },
  };
};
