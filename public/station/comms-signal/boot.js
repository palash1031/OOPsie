// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();

  station.comms.queue({ id: 'msg-ruiz-1871', from: 'Cmdr. Ruiz', time: '18:41', text: 'Has anyone seen my coffee filter? It is not a drill. It is a filter.' });
  station.comms.queue({ id: 'msg-osei-1872', from: 'Dr. Osei', time: '18:42', text: 'Weekly vitals. Everyone is fine, including, for once, the Commander.' });
  station.comms.queue({ id: 'msg-toll-1873', from: 'Eng. Toll', time: '18:43', text: 'Requesting S-band pass times for tomorrow.' });
  station.comms.queue({ id: 'msg-kip-1874', from: 'Kip (intern)', time: '18:44', text: 'is the signal meter supposed to blink this much' });

  station.ui.mount(document.getElementById('ground-link'));
  // Tune Earth's signal meter to the crew's band, then bring Ground Link up.
  station.comms.tune().then(() => station.ui.render());
};
