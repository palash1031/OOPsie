// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('sickbay'));

  // The roster, then the muster against it.
  station.med
    .loadRoster()
    .then((crew) => {
      station.med.roster = crew;
      if (!crew.length) console.warn('sickbay › roster came back empty');
      station.ui.render();
      return station.med.muster();
    })
    .catch((error) => console.warn('sickbay › ' + error.message))
    .finally(() => station.ui.render());

  // Today's appointments, and the next one acknowledged.
  station.med
    .loadSchedule()
    .then((schedule) => {
      station.med.schedule = schedule;
      station.ui.render();
      return station.med.ackNext();
    })
    .catch((error) => console.warn('sickbay › ' + error.message))
    .finally(() => station.ui.render());
};
