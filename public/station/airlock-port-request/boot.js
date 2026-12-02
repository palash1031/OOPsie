// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('dockmaster'));

  // Earth's port map, then the docking form, then the next arrival's docking request and its prep.
  station.dock.sync();
};
