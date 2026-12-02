// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('dockmaster'));

  // The hatch stays locked down until Earth's pressure check comes back.
  station.dock.checkPressure().catch((error) => console.warn('dockmaster › ' + error.message));
};
