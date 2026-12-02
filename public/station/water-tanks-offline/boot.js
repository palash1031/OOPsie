// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.water.queue = station.config.water.queue.map((order) => ({ ...order, status: 'waiting' }));
  station.ui.mount(document.getElementById('reclaim'));

  // Each part of Reclaim asks Earth for what it needs, and says so if it can't get through.
  const attempt = (part, work) =>
    work
      .catch((error) => {
        station.ui.errors[part] = error.message;
        console.warn('reclaim › ' + error.message);
      })
      .finally(() => station.ui.render());
  attempt('tanks', station.water.loadTanks());
  attempt('schedule', station.water.loadSchedule());
  attempt('dispenser', station.water.serve());
};
