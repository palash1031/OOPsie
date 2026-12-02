// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('atmo'));

  station.atmo.sync();
  // Until Earth has acknowledged the scrubbers and taken the telemetry, Atmo tries again every 6 s.
  setInterval(() => {
    if (!station.atmo.settled()) station.atmo.sync();
  }, station.config.atmo.retryMs);
};
