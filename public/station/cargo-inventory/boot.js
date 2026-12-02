// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('stowage'));

  // The inventory and the crew's pick lists, from Earth.
  station.cargo.sync();
  station.picks.load();
};
