// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('gridline'));

  // Reads the grid from Earth. In an eclipse, Gridline sheds loads and locks the critical breakers until sunrise.
  station.power.sync();
};
