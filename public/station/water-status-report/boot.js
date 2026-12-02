// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('reclaim'));

  // The daily report goes to Earth (if the crew left it on), and Reclaim's line
  // goes in tonight's crew digest.
  const warn = (error) => console.warn('reclaim › ' + error.message);
  if (station.config.water.daily) {
    station.water.report().catch(warn).finally(() => station.ui.render());
  }
  station.water.sendDigest().catch(warn).finally(() => station.ui.render());
  station.ui.render();
};
