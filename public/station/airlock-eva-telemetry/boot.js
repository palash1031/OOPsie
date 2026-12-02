// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('dockmaster'));

  // The suit reports now and every 6 s after, and the hatch log syncs alongside until Earth has it.
  station.dock.tick();
  setInterval(() => station.dock.tick(), station.config.eva.intervalMs);
};
