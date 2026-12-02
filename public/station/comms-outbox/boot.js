// Boot sequence. Mission Control calls station.boot() once the ground link is up.
station.boot = function boot() {
  station.config = station.loadConfig();

  station.comms.queue({ id: 'msg-ruiz-1611', from: 'Cmdr. Ruiz', time: '16:11', text: 'COFFEE FILTERS ☕☕☕ STATUS??' });
  station.comms.queue({ id: 'msg-osei-1612', from: 'Dr. Osei', time: '16:12', text: 'Crew vitals attached. Everyone is fine except the Commander.' });
  station.comms.queue({ id: 'msg-toll-1613', from: 'Eng. Toll', time: '16:13', text: 'Array B rotation logs, as requested.' });
  station.comms.queue({ id: 'msg-kip-1614', from: 'Kip (intern)', time: '16:14', text: 'happy birthday mom 🎂 (properly this time)' });

  station.ui.mount(document.getElementById('ground-link'));

  station.comms.flush();
  station.comms.setStatus('Kip', '🛰️ on break');
  station.comms.sendTelemetry({ id: 'tlm-1615', o2: 20.9, co2: 0.04 });
};
