// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('gridline'));

  // Reads the grid and the Sun from Earth, then keeps the arrays on the Sun.
  station.power
    .load()
    .then(() => station.power.start())
    .catch((error) => console.warn('gridline › ' + error.message));
};
