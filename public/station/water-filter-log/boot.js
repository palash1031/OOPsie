// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('reclaim'));
  station.ui.mountFilters();

  // Earth keeps a copy of the log, and plans the next filter change.
  station.water.syncLog()
    .then(() => station.ui.render())
    .catch((error) => console.warn('reclaim › ' + error.message));
  station.water.planNext()
    .then(() => station.ui.render())
    .catch((error) => console.warn('reclaim › ' + error.message));
};
