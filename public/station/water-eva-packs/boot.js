// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('reclaim'));

  const warn = (error) => console.warn('reclaim › ' + error.message);
  // Today's EVA: Earth's plan, then a water pack for everyone going out.
  station.water.loadEvaPlan().catch(warn).finally(() => station.ui.render());
  // The fountain primes its line with a quick fill whenever Reclaim starts.
  station.water.quickFill().catch(warn).finally(() => station.ui.render());
  station.ui.render();
};
