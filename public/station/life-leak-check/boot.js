// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('atmo'));

  // Once the sensors are in, Atmo checks for leaks and sends the pressure report. The next round is in an hour.
  station.atmo.start();
};
