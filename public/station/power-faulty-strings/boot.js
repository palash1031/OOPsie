// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('gridline'));

  // Reads the strings and takes the faulty ones off the bus, then sends Earth the power budget.
  station.power
    .refresh()
    .then(() => station.power.budget())
    .catch((error) => console.warn('gridline › ' + error.message));
};
