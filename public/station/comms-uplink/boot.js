// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();

  station.comms.queue({ id: 'msg-ruiz-1401', from: 'Cmdr. Ruiz', time: '14:01', text: 'Requesting a new coffee filter. This is not a drill.' });
  station.comms.queue({ id: 'msg-osei-1402', from: 'Dr. Osei', time: '14:02', text: 'Weekly crew vitals attached. Everyone is fine except the Commander.' });
  station.comms.queue({ id: 'msg-toll-1403', from: 'Eng. Toll', time: '14:03', text: 'Solar array B rotation logs for the ground team.' });
  station.comms.queue({ id: 'msg-kip-1404', from: 'Kip (intern)', time: '14:04', text: 'is the uplink down for anyone else or just me' });

  station.ui.mount(document.getElementById('ground-link'));

  station.comms.flush();
  setInterval(() => station.comms.flush(), 6000);
};
