// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  // Until a fresh reading arrives, the gauges show the last one Atmo saw.
  station.atmo.state = { ...station.config.atmo.lastKnown };
  station.ui.mount(document.getElementById('atmo'));

  station.atmo.poll();
  // A fresh reading every 6 s.
  setInterval(() => station.atmo.poll(), station.config.atmo.pollMs);
};
