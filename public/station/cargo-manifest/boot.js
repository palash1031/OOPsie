// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('stowage'));

  // What goes home is loaded first, so its manifest goes first. Then the resupply's.
  station.cargo.submitDownmass().then(() => station.cargo.submitResupply());
};
