// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.water.queue = station.config.water.queue.map((order) => ({ ...order, status: 'waiting' }));
  station.ui.mount(document.getElementById('reclaim'));

  // Once Earth's readings are in, the dispenser pours the queue, and the daily
  // water report goes to Earth.
  const warn = (error) => console.warn('reclaim › ' + error.message);
  station.water.loadTanks().then(() => {
    station.ui.render();
    station.water.serve().catch(warn).finally(() => station.ui.render());
    station.water.report().catch(warn).finally(() => station.ui.render());
  }, warn);
};
