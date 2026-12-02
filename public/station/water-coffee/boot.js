// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.water.queue = station.config.water.queue.map((order) => ({ ...order, status: 'waiting' }));
  station.ui.mount(document.getElementById('reclaim'));

  // Earth keeps today's count. Once it's in, the dispenser pours the queue, and
  // Dr. Osei's EVA hydration plan goes to the flight surgeon.
  const warn = (error) => console.warn('reclaim › ' + error.message);
  station.water.loadUsage().then(() => {
    station.water.serve().catch(warn).finally(() => station.ui.render());
    station.hydration.submit().catch(warn).finally(() => station.ui.render());
  }, warn);
};
