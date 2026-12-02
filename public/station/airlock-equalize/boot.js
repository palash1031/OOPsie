// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('dockmaster'));

  // The pressure from Earth, then the outer hatch for the EVA, then the EVA prep.
  station.dock.sync();
};
