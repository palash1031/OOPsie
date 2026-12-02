// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('stowage'));

  // The paperwork for the next ship goes to Earth as soon as the link is up.
  station.orders.submit(station.config.cargo.resupply);
  station.downmass.submit(station.config.cargo.goingHome);
};
