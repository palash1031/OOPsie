// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('helm'));

  station.helm.sync();
  // Until Earth accepts the burn plan and the fuel report, Helm tries again every 6 s.
  setInterval(() => {
    if (!station.helm.settled()) station.helm.sync();
  }, station.config.nav.retryMs);
};
