// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.med.loadCheckup();
  station.ui.mount(document.getElementById('sickbay'));

  // Earth's roster first: the checkup and the room report go by its crew cards.
  station.med
    .loadRoster()
    .then(() => {
      station.ui.render();
      station.med
        .book()
        .catch((error) => console.warn('sickbay › ' + error.message))
        .finally(() => station.ui.render());
      station.med
        .reportRoom()
        .catch((error) => console.warn('sickbay › ' + error.message))
        .finally(() => station.ui.render());
    })
    .catch((error) => console.warn('sickbay › ' + error.message));
};
