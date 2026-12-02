// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('gridline'));

  // Reads the grid, then plans the battery's charge around the eclipses ahead.
  station.power
    .load()
    .then(() => station.power.planCharge('charge-1'))
    .catch((error) => console.warn('gridline › ' + error.message));
};
