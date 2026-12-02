// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('gridline'));

  // Reads the grid from Earth, then reports how it stands.
  station.power.sync().catch((error) => console.warn('gridline › ' + error.message));
};
