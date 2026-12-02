// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('sickbay'));

  // Earth's vitals first: the board and the handoff are built from them.
  station.med
    .loadVitals()
    .then(() => {
      station.med.load();
      station.ui.renderBoard();
      return station.med.handoff();
    })
    .catch((error) => console.warn('sickbay › ' + error.message))
    .finally(() => station.ui.render());
};
