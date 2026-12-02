// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('stowage'));

  // Today's pick list from Earth, each pick's bin, and the route through the hold.
  station.cargo.sync();
};
