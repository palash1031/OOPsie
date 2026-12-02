// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();

  station.calls.queue({ id: 'call-ruiz', crew: 'Cmdr. Ruiz', with: 'his sister', slot: '14:20' });
  station.calls.queue({ id: 'call-osei', crew: 'Dr. Osei', with: 'her mother', slot: '14:40' });
  station.calls.queue({ id: 'call-kip', crew: 'Kip (intern)', with: 'his mom, on her birthday', slot: '15:00' });

  station.ui.mount(document.getElementById('ground-link'));

  station.news.refresh();
  station.calls.bookAll();
};
