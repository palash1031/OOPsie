// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('gridline'));

  // Reads the grid, then gets the breakers ready for the next eclipse.
  station.power
    .load()
    .then(() => station.power.prepEclipse())
    .catch((error) => console.warn('gridline › ' + error.message));
};
