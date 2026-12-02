// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();
  station.ui.mount(document.getElementById('ground-link'));

  // Earth delivers the inbox first. The receipts and the drafts sync belong to that delivery.
  station.inbox.open().then(() => {
    station.inbox.readAll();
    station.drafts.sync();
  });
};
