// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();

  // Tonight's rota: six empty bunks, then the crew in the order they picked.
  station.rota.load();
  station.rota.reset();
  station.rota.assign(station.rota.order);
  station.ui.mount(document.getElementById('sickbay'));

  // Earth gets the rota and the night watch.
  station.rota
    .send()
    .catch((error) => console.warn('sickbay › ' + error.message))
    .finally(() => station.ui.render());
  station.rota
    .nightWatch()
    .catch((error) => console.warn('sickbay › ' + error.message))
    .finally(() => station.ui.render());
};
