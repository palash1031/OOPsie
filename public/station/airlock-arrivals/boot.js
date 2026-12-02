// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('dockmaster'));

  // Earth's arrivals board, then the next arrival is confirmed and its hatch prepped.
  station.dock.sync();
};
