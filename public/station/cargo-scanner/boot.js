// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('stowage'));

  // Look up the scans waiting on the scanner, and tell Earth about the bin the crew restocked.
  for (const code of station.config.cargo.queued) station.cargo.scan(code);
  station.restock.scan();
};
