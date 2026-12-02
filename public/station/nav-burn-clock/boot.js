// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('helm'));

  station.helm.sync();
  // Until the next burn is armed and on Mission Control's calendar, Helm tries again every 6 s.
  setInterval(() => {
    if (!station.helm.settled()) station.helm.sync();
  }, station.config.nav.retryMs);
};
