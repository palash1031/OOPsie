// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('dockmaster'));

  // The hatches from Earth, then hatch B closes behind the crew, and their suits report in.
  station.dock.sync();
};
