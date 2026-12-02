// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('sickbay'));

  // The prescriptions go to the flight surgeon, and this week's restock to the pharmacy.
  station.med
    .syncRx()
    .catch((error) => console.warn('sickbay › ' + error.message))
    .finally(() => station.ui.render());
  station.pharmacy
    .restock()
    .catch((error) => console.warn('sickbay › ' + error.message))
    .finally(() => station.ui.render());
};
