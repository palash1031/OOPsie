// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('sickbay'));

  // The watchlist's vitals, and the daily report to the flight surgeon.
  station.med.refresh();
  station.med
    .dailyReport()
    .catch((error) => console.warn('sickbay › ' + error.message))
    .finally(() => station.ui.render());
};
