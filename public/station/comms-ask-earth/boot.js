// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('ground-link'));

  // The Commander's saved questions, asked again.
  for (const q of station.config.comms.searches) station.ask.submit(q, 'Cmdr. Ruiz');
  // Kip is looking for last year's birthday message.
  station.archive.open('happy birthday mom & dad', 'Kip (intern)');
};
